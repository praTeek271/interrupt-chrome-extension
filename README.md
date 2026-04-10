# Interrupt — Chrome Extension

Redirects distracting websites to your personal interrupt page.
Manage everything from the popup UI — no file editing needed.

---

## Install (local / unpacked)

1. Go to chrome://extensions
2. Toggle ON "Developer mode" (top right)
3. Click "Load unpacked" → select this folder
4. Pin the extension from the puzzle icon in Chrome toolbar

---

## Usage

Click the Interrupt icon in your toolbar:

1. "Redirect to" dropdown — pick your Vercel URL
   - Select "Other" to type a custom URL
   - Custom URLs are remembered and added to the dropdown
2. Add sites — type a domain (e.g. reddit.com) and hit Add or Enter
   - Full URLs work too (https://www.reddit.com) — gets cleaned automatically
3. Hit "Save & Apply" — rules are live instantly, no restart needed

---

## Publishing to Chrome Web Store (public)

1. Zip just the extension folder contents (not the folder itself)
2. Go to https://chrome.google.com/webstore/devconsole
3. Pay one-time $5 developer registration fee
4. Click "New Item" → upload the zip
5. Fill in: name, description, screenshots (1280x800 or 640x400), category = "Productivity"
6. Submit for review — takes 1-7 days

---

## Files

  manifest.json   — extension config
  background.js   — service worker, handles dynamic rule updates
  popup.html      — the UI
  popup.js        — all UI logic
  rules.json      — starts empty, rules managed dynamically via popup
  icon.png        — 128x128 extension icon
