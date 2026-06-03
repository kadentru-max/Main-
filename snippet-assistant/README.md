# Snippet Assistant

A small personal desktop app (macOS + Windows) that lets you:

1. Press a global hotkey (default **⌘⇧S** on Mac, **Ctrl+Shift+S** on Windows).
2. Drag a box over any part of your screen — a form field, a question, something you're reading.
3. The cropped screenshot is sent to **your own logged-in ChatGPT account** (your Premium subscription) inside the app.
4. The answer is scraped back and shown in the app's panel, with a **Copy** button.

It's built with [Electron](https://www.electronjs.org/) so one codebase runs on both platforms.

---

## ⚠️ Important: how it uses your ChatGPT account

A ChatGPT **Plus/Premium subscription does not include OpenAI API access** — the API is billed and authenticated separately. So this app does **not** use an API key. Instead it embeds the **chatgpt.com** website (you log in once; the session persists) and *automates that page* — it attaches the image, types the prompt, sends it, and reads the reply.

Please understand the trade-offs:

- **Against OpenAI's Terms of Service.** OpenAI requires the API for programmatic/automated access. Automating the website **can get your account flagged or banned.** Use at your own risk on your personal account.
- **Brittle.** It depends on ChatGPT's page layout. When OpenAI changes the site, automation can break. All the page selectors are centralized in [`src/preload/chatgpt-inject.js`](src/preload/chatgpt-inject.js) (the `SEL` object) so fixes are a one-place edit.
- **Bot protection.** ChatGPT's Cloudflare protection may occasionally block automated sends or require you to re-log-in inside the embedded panel.

**The robust, supported alternative** is the OpenAI API (a separate key, pay-per-use — typically a fraction of a cent per snip with a vision model). The "send to GPT" step is isolated, so an API mode can be added later with minimal change. Ask if you want that.

---

## Setup

Requires [Node.js](https://nodejs.org/) 18+.

```bash
cd snippet-assistant
npm install
npm start
```

On first launch:

1. The right-hand panel shows ChatGPT — **log into your account there once.** The login persists between runs.
2. **macOS only:** grant Screen Recording permission. The first capture will be blank until you do — go to **System Settings → Privacy & Security → Screen Recording**, enable *Snippet Assistant* (or Electron, during development), then fully quit and reopen the app.

## Using it

1. Press your hotkey (or click **📸 Snip**).
2. Drag a rectangle over the region. Press **Esc** to cancel.
3. The app window comes forward with your snippet and a prompt. Edit the prompt if you like.
4. Click **Ask ChatGPT**. The answer appears in the **Answer** panel — click **Copy** to paste it into your form.

You can collapse the ChatGPT panel with **Hide ChatGPT** once you're logged in, and change the hotkey / default prompt under **⚙**.

## Building installers

```bash
npm run dist:mac   # → dist/*.dmg   (run on macOS)
npm run dist:win   # → dist/*.exe   (run on Windows)
```

## Tests

```bash
npm test
```

Covers the DPI/multi-monitor crop math in [`src/main/capture.js`](src/main/capture.js). The GUI / capture / ChatGPT-automation flow is verified manually (it needs a real screen, your login, and OS screen-capture permission).

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Blank/black snippet on macOS | Screen Recording permission not granted — see Setup. |
| "Could not find the ChatGPT message box" | You're logged out, or ChatGPT changed its layout. Log in via the panel; if it persists, update the `SEL` selectors in `src/preload/chatgpt-inject.js`. |
| Image doesn't attach | ChatGPT changed its file input — check `SEL.fileInput`; the app also tries a paste fallback. |
| Hotkey does nothing | Another app may have claimed it. Change it under ⚙. |
| Capture is offset/wrong on a scaled monitor | DPI mismatch — the crop math is in `computeCropRect`; run `npm test` and adjust if your setup is unusual. |

## How it works

```
Hotkey → transparent overlay (drag a rectangle)
       → desktopCapturer grabs the display → crop to selection (DPI-aware)
       → inject PNG + prompt into the embedded ChatGPT webview
       → wait for the reply to finish streaming → scrape the answer
       → render it (markdown) in the app panel
```

| Path | Role |
| --- | --- |
| `src/main/main.js` | App lifecycle, global hotkey, capture pipeline, IPC. |
| `src/main/capture.js` | Screen capture + DPI-aware crop (`computeCropRect`). |
| `src/main/overlay.js` | Per-display transparent region-selection windows. |
| `src/preload/chatgpt-inject.js` | The in-page ChatGPT automation (centralized selectors). |
| `src/renderer/*` | The app UI + embedded ChatGPT `<webview>`. |
