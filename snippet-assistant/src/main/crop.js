'use strict';

/**
 * Pure, testable crop math (no Electron dependency).
 *
 * Selection coordinates come from the overlay window in DIPs (device-independent
 * pixels, the units Electron's `screen` API uses). The captured thumbnail is in
 * physical pixels, so we scale by `scaleFactor` (1 on most Windows displays, 2 on
 * Retina, 1.25/1.5 on scaled Win10) and subtract the display's own origin so the
 * crop is relative to the captured display rather than the whole virtual desktop.
 *
 * @param {{x:number,y:number,width:number,height:number}} selection - in DIPs, virtual-desktop coords
 * @param {{x:number,y:number}} displayOrigin - display bounds origin in DIPs
 * @param {number} scaleFactor - display scale factor
 * @param {{width:number,height:number}} captureSize - physical px size of the captured image
 * @returns {{x:number,y:number,width:number,height:number}} crop rect in physical px, clamped
 */
function computeCropRect(selection, displayOrigin, scaleFactor, captureSize) {
  const rawX = (selection.x - displayOrigin.x) * scaleFactor;
  const rawY = (selection.y - displayOrigin.y) * scaleFactor;
  const rawW = selection.width * scaleFactor;
  const rawH = selection.height * scaleFactor;

  const x = Math.max(0, Math.round(rawX));
  const y = Math.max(0, Math.round(rawY));
  // Clamp so x+width never exceeds the captured image bounds.
  const width = Math.max(1, Math.min(Math.round(rawW), captureSize.width - x));
  const height = Math.max(1, Math.min(Math.round(rawH), captureSize.height - y));

  return { x, y, width, height };
}

module.exports = { computeCropRect };
