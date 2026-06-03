'use strict';

const { BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');

/**
 * Show a transparent, frameless, always-on-top selection overlay across every
 * display. The user drags a rectangle; we resolve with the selection (in DIPs,
 * virtual-desktop coordinates) plus the display it landed on. Esc / right-click
 * cancels and resolves with null.
 *
 * @returns {Promise<{selection:{x,y,width,height}, display:Electron.Display}|null>}
 */
function selectRegion() {
  return new Promise((resolve) => {
    const displays = screen.getAllDisplays();
    const windows = [];
    let settled = false;

    const cleanup = () => {
      ipcMain.removeListener('overlay:selected', onSelected);
      ipcMain.removeListener('overlay:cancel', onCancel);
      for (const win of windows) {
        if (!win.isDestroyed()) win.close();
      }
    };

    const finish = (value) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };

    const onSelected = (_event, rect) => {
      // rect is in screen DIPs already (overlay reports window bounds + local rect).
      const display = screen.getDisplayMatching({
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        width: Math.max(1, Math.round(rect.width)),
        height: Math.max(1, Math.round(rect.height)),
      });
      finish({ selection: rect, display });
    };

    const onCancel = () => finish(null);

    ipcMain.on('overlay:selected', onSelected);
    ipcMain.on('overlay:cancel', onCancel);

    for (const display of displays) {
      const { x, y, width, height } = display.bounds;
      const win = new BrowserWindow({
        x,
        y,
        width,
        height,
        frame: false,
        transparent: true,
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: false,
        movable: false,
        hasShadow: false,
        enableLargerThanScreen: true,
        fullscreenable: false,
        webPreferences: {
          preload: path.join(__dirname, '..', 'preload', 'overlay-preload.js'),
          contextIsolation: true,
          nodeIntegration: false,
        },
      });
      win.setAlwaysOnTop(true, 'screen-saver');
      win.loadFile(path.join(__dirname, '..', 'renderer', 'overlay.html'));
      // Tell the overlay its own origin so it can convert local mouse coords → DIPs.
      win.webContents.once('did-finish-load', () => {
        win.webContents.send('overlay:init', { originX: x, originY: y });
      });
      windows.push(win);
    }

    if (displays.length === 0) finish(null);
  });
}

module.exports = { selectRegion };
