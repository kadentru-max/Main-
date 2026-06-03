'use strict';

const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  hotkey: process.platform === 'darwin' ? 'Command+Shift+S' : 'Control+Shift+S',
  promptTemplate:
    'Look at this screenshot and help me. If it is a question or form field, ' +
    'give me the exact answer/text to enter, concisely. If it is something I am ' +
    'reading, explain it briefly.',
  chatGptVisible: true,
};

function settingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function load() {
  try {
    const raw = fs.readFileSync(settingsPath(), 'utf8');
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}

function save(partial) {
  const merged = { ...load(), ...partial };
  try {
    fs.writeFileSync(settingsPath(), JSON.stringify(merged, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save settings:', err);
  }
  return merged;
}

module.exports = { load, save, DEFAULTS };
