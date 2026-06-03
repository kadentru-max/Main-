'use strict';

const els = {
  status: document.getElementById('status'),
  shot: document.getElementById('shot'),
  shotImg: document.getElementById('shotImg'),
  prompt: document.getElementById('promptBox'),
  ask: document.getElementById('askBtn'),
  answer: document.getElementById('answer'),
  copy: document.getElementById('copyBtn'),
  snip: document.getElementById('snipBtn'),
  toggleChat: document.getElementById('toggleChat'),
  chatpane: document.getElementById('chatpane'),
  webview: document.getElementById('cgpt'),
  settingsBtn: document.getElementById('settingsBtn'),
  settings: document.getElementById('settings'),
  hotkeyInput: document.getElementById('hotkeyInput'),
  tmplInput: document.getElementById('tmplInput'),
  saveSettings: document.getElementById('saveSettings'),
};

let currentShot = null; // data URL of the latest capture
let answerText = '';

function setStatus(msg, kind = '') {
  els.status.textContent = msg;
  els.status.className = 'status' + (kind ? ' ' + kind : '');
}

function renderAnswer(markdown) {
  answerText = markdown;
  // marked is loaded as a UMD global; fall back to plain text if absent.
  els.answer.innerHTML =
    window.marked && typeof window.marked.parse === 'function'
      ? window.marked.parse(markdown)
      : markdown.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  els.copy.disabled = !markdown;
}

// --- capture wiring ----------------------------------------------------------
window.api.onCapture(({ dataUrl, prompt }) => {
  currentShot = dataUrl;
  els.shotImg.src = dataUrl;
  els.shot.classList.remove('hidden');
  if (!els.prompt.value.trim()) els.prompt.value = prompt || '';
  els.ask.disabled = false;
  setStatus('Snippet captured. Review the prompt and click “Ask ChatGPT”.');
});

window.api.onCaptureError((msg) => setStatus('Capture error: ' + msg, 'error'));

els.snip.addEventListener('click', () => window.api.startCapture());

// --- ask ChatGPT -------------------------------------------------------------
els.ask.addEventListener('click', async () => {
  if (!currentShot) return;
  els.ask.disabled = true;
  setStatus('Sending to ChatGPT…', 'busy');
  renderAnswer('');

  try {
    const script = window.api.buildChatGptScript(currentShot, els.prompt.value);
    const result = await els.webview.executeJavaScript(script, true);
    if (result && result.answer) {
      renderAnswer(result.answer);
      setStatus('Done.');
    } else {
      setStatus((result && result.error) || 'No answer returned.', 'error');
    }
  } catch (err) {
    setStatus('Failed: ' + (err && err.message ? err.message : err), 'error');
  } finally {
    els.ask.disabled = false;
  }
});

// --- copy --------------------------------------------------------------------
els.copy.addEventListener('click', async () => {
  if (!answerText) return;
  await navigator.clipboard.writeText(answerText);
  setStatus('Answer copied to clipboard.');
});

// --- toggle chat pane --------------------------------------------------------
els.toggleChat.addEventListener('click', () => {
  const hidden = els.chatpane.classList.toggle('hidden');
  els.toggleChat.textContent = hidden ? 'Show ChatGPT' : 'Hide ChatGPT';
  window.api.setSettings({ chatGptVisible: !hidden });
});

// --- settings ----------------------------------------------------------------
els.settingsBtn.addEventListener('click', () => els.settings.classList.toggle('hidden'));

els.saveSettings.addEventListener('click', async () => {
  await window.api.setSettings({
    hotkey: els.hotkeyInput.value.trim(),
    promptTemplate: els.tmplInput.value,
  });
  setStatus('Settings saved.');
});

(async () => {
  const s = await window.api.getSettings();
  els.hotkeyInput.value = s.hotkey;
  els.tmplInput.value = s.promptTemplate;
  els.prompt.value = s.promptTemplate;
  if (s.chatGptVisible === false) {
    els.chatpane.classList.add('hidden');
    els.toggleChat.textContent = 'Show ChatGPT';
  }
  setStatus(`Ready. Press ${s.hotkey} (or click “Snip”) to capture.`);
})();
