'use strict';

/**
 * Builds the JavaScript string that runs *inside* the ChatGPT webview's page
 * context (via webview.executeJavaScript). It attaches the screenshot, types the
 * prompt, sends it, waits for the streamed reply to finish, and returns the
 * assistant's answer as markdown text.
 *
 * Because this runs in the page (no Node), everything is self-contained. The
 * image and prompt are injected as JSON literals. All ChatGPT-specific selectors
 * live in the SEL object so a future redesign is a one-place fix.
 *
 * @param {string} dataUrl - cropped screenshot as a PNG data URL
 * @param {string} promptText - the prompt to send alongside the image
 * @returns {string} script source to pass to webContents/webview.executeJavaScript
 */
function buildInjectionScript(dataUrl, promptText) {
  const payload = JSON.stringify({ dataUrl, promptText });

  return `(async () => {
  const { dataUrl, promptText } = ${payload};

  // --- Centralized selectors (update here if ChatGPT's DOM changes) ----------
  const SEL = {
    fileInput: 'input[type="file"]',
    composer: '#prompt-textarea, div[contenteditable="true"][id="prompt-textarea"], textarea[data-id]',
    sendButton: 'button[data-testid="send-button"], button[aria-label="Send prompt"], button[aria-label*="Send"]',
    stopButton: 'button[data-testid="stop-button"], button[aria-label*="Stop"]',
    assistantMsg: '[data-message-author-role="assistant"]',
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const waitFor = async (fn, timeout = 15000, interval = 150) => {
    const start = Date.now();
    for (;;) {
      const v = fn();
      if (v) return v;
      if (Date.now() - start > timeout) return null;
      await sleep(interval);
    }
  };

  function dataUrlToFile(url, name) {
    const [meta, b64] = url.split(',');
    const mime = (meta.match(/data:(.*?);base64/) || [])[1] || 'image/png';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new File([bytes], name, { type: mime });
  }

  try {
    const file = dataUrlToFile(dataUrl, 'snippet.png');

    // 1) Attach the image. Preferred path: ChatGPT's hidden file input.
    let attached = false;
    const input = document.querySelector(SEL.fileInput);
    if (input) {
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      attached = true;
    }

    // Fallback: synthesize a paste of the image onto the composer.
    const composer = await waitFor(() => document.querySelector(SEL.composer), 8000);
    if (!composer) return { error: 'Could not find the ChatGPT message box. Are you logged in?' };

    if (!attached) {
      const dt = new DataTransfer();
      dt.items.add(file);
      composer.focus();
      composer.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, clipboardData: dt }));
    }

    // Give the upload a moment to register before we type/send.
    await sleep(1200);

    // 2) Type the prompt into the composer.
    composer.focus();
    if (composer.tagName === 'TEXTAREA') {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
      setter.call(composer, promptText);
      composer.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      // contenteditable / ProseMirror
      document.execCommand('insertText', false, promptText);
      composer.dispatchEvent(new InputEvent('input', { bubbles: true }));
    }

    await sleep(300);

    // 3) Send. Prefer the button; fall back to Enter.
    const sendBtn = document.querySelector(SEL.sendButton);
    if (sendBtn && !sendBtn.disabled) {
      sendBtn.click();
    } else {
      composer.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    }

    // 4) Wait for streaming to start, then finish.
    const countBefore = document.querySelectorAll(SEL.assistantMsg).length;
    await waitFor(
      () =>
        document.querySelector(SEL.stopButton) ||
        document.querySelectorAll(SEL.assistantMsg).length > countBefore,
      20000,
    );

    // Streaming is done when the stop button disappears and the message stabilizes.
    let lastText = '';
    let stableCount = 0;
    const start = Date.now();
    while (Date.now() - start < 120000) {
      await sleep(500);
      const msgs = document.querySelectorAll(SEL.assistantMsg);
      const last = msgs[msgs.length - 1];
      const text = last ? last.innerText.trim() : '';
      const streaming = !!document.querySelector(SEL.stopButton);
      if (!streaming && text && text === lastText) {
        stableCount++;
        if (stableCount >= 2) break; // unchanged for ~1s and not streaming
      } else {
        stableCount = 0;
      }
      lastText = text;
    }

    if (!lastText) return { error: 'No response was captured from ChatGPT.' };
    return { answer: lastText };
  } catch (err) {
    return { error: String(err && err.message ? err.message : err) };
  }
})();`;
}

module.exports = { buildInjectionScript };
