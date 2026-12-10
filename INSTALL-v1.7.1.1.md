# OSC Workspace v1.7.1.1 — Priority Inbox Row Layout

## Fastest update (3 files)
1. Download/extract the full ZIP. In GitHub repository `panpacificu/osc-dashboard`, replace **`index.html`**, **`dashboard-v17.js`**, and **`overhaul.css`** with the files in the ZIP. These are the only required files.
2. Commit to `main`, and allow GitHub Pages to publish the changes.
3. Open `https://panpacificu.github.io/osc-dashboard/` and hard-refresh (`Ctrl + Shift + R`). If still cached, use an incognito window.
4. Confirm Priority Inbox is now a compact **vertical list of full-width rows**, not three side-by-side cards. Each row opens the matching request's Project Page.

## Complete repository replacement
If you prefer uploading the entire ZIP, upload all frontend files to the repository root, not inside a wrapper folder. The ZIP includes `config.js` and backend source for completeness.

**IMPORTANT:** Keep your current working `config.js` or check its `API_URL` against your actual Dashboard Apps Script deployment before overwriting it. The package carries forward the v1.7.1 URL unchanged and updates only display version and changelog.

Do not replace or redeploy Apps Script for this UI fix. Do not touch Form.gs or Tracker.gs.

## Version display (optional)
To show the updated version in the page footer if you kept your existing live `config.js`, edit just the `APP_VERSION` to `v1.7.1.1` and the `LAST_UPDATED` text. No API_URL changes are required.
