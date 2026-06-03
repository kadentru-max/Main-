'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { computeCropRect } = require('../src/main/crop.js');

test('1x display, origin at 0,0 — straight passthrough', () => {
  const crop = computeCropRect(
    { x: 100, y: 50, width: 200, height: 80 },
    { x: 0, y: 0 },
    1,
    { width: 1920, height: 1080 },
  );
  assert.deepStrictEqual(crop, { x: 100, y: 50, width: 200, height: 80 });
});

test('2x Retina display scales coordinates', () => {
  const crop = computeCropRect(
    { x: 100, y: 50, width: 200, height: 80 },
    { x: 0, y: 0 },
    2,
    { width: 3840, height: 2160 },
  );
  assert.deepStrictEqual(crop, { x: 200, y: 100, width: 400, height: 160 });
});

test('secondary display subtracts its origin', () => {
  // Selection on a second monitor that starts at virtual x=1920.
  const crop = computeCropRect(
    { x: 2020, y: 50, width: 100, height: 60 },
    { x: 1920, y: 0 },
    1,
    { width: 1920, height: 1080 },
  );
  assert.deepStrictEqual(crop, { x: 100, y: 50, width: 100, height: 60 });
});

test('clamps so crop never exceeds captured bounds', () => {
  const crop = computeCropRect(
    { x: 1900, y: 1060, width: 200, height: 200 },
    { x: 0, y: 0 },
    1,
    { width: 1920, height: 1080 },
  );
  assert.strictEqual(crop.x + crop.width <= 1920, true);
  assert.strictEqual(crop.y + crop.height <= 1080, true);
});

test('fractional Windows scaling (1.5x) rounds sensibly', () => {
  const crop = computeCropRect(
    { x: 100, y: 100, width: 50, height: 50 },
    { x: 0, y: 0 },
    1.5,
    { width: 2880, height: 1620 },
  );
  assert.deepStrictEqual(crop, { x: 150, y: 150, width: 75, height: 75 });
});
