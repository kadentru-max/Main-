'use strict';

const { desktopCapturer, screen, nativeImage } = require('electron');
const { computeCropRect } = require('./crop');

/**
 * Capture the given display and crop it to the selection rectangle.
 * @param {Electron.Display} display
 * @param {{x:number,y:number,width:number,height:number}} selection - in DIPs
 * @returns {Promise<{dataUrl:string, empty:boolean}>} cropped PNG as a data URL
 */
async function captureRegion(display, selection) {
  const scaleFactor = display.scaleFactor || 1;
  // Request a thumbnail at the display's full physical resolution.
  const thumbnailSize = {
    width: Math.round(display.size.width * scaleFactor),
    height: Math.round(display.size.height * scaleFactor),
  };

  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize,
  });

  const source = pickSourceForDisplay(sources, display);
  if (!source) {
    throw new Error('Could not find a screen source for the selected display.');
  }

  const full = source.thumbnail;
  const fullSize = full.getSize();
  const crop = computeCropRect(selection, display.bounds, scaleFactor, fullSize);
  const cropped = full.crop(crop);

  return {
    dataUrl: cropped.toDataURL(),
    // A fully transparent / zero-size image usually means macOS Screen Recording
    // permission has not been granted yet.
    empty: cropped.isEmpty() || isLikelyBlank(full),
  };
}

/**
 * desktopCapturer screen sources expose a numeric `display_id` (as a string) on
 * most platforms; fall back to index order when it is unavailable.
 */
function pickSourceForDisplay(sources, display) {
  const byId = sources.find((s) => String(s.display_id) === String(display.id));
  if (byId) return byId;
  return sources[0] || null;
}

/**
 * Cheap heuristic for the macOS "no screen-recording permission" case, where the
 * capture comes back as a uniform black image.
 */
function isLikelyBlank(image) {
  try {
    const size = image.getSize();
    if (size.width === 0 || size.height === 0) return true;
    const bitmap = image.toBitmap(); // BGRA
    // Sample a handful of pixels; if every sampled pixel is pure black, treat as blank.
    const step = Math.max(4, Math.floor(bitmap.length / (64 * 4)) * 4);
    for (let i = 0; i < bitmap.length; i += step) {
      if (bitmap[i] !== 0 || bitmap[i + 1] !== 0 || bitmap[i + 2] !== 0) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

module.exports = { computeCropRect, captureRegion, nativeImage, screen };
