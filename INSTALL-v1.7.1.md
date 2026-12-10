# OSC Workspace v1.7.1 — frontend UI cleanup

## What changed
- Main page title is **Requests**, without the earlier sentence or supporting paragraph.
- KPI cards display just their label and number.
- Priority inbox stays as a horizontal row of cards; mobile can swipe sideways.
- Request Database is labeled **Database**.
- Statistics, Project, Reports, and floating tools menu have less repeated explanatory text.
- An actionable status notification hangs at the top if there are overdue or unassigned requests. Click × to dismiss; the dismissal persists for the browser tab until the counts change.
- Save/error toast notifications are also dismissible near the top.

## Upgrade from v1.7.0
1. Back up the working GitHub repository and preserve your production `config.js` API URL.
2. Upload the full frontend files from this package into the **root** of `panpacificu/osc-dashboard`, maintaining exact names and keeping `.nojekyll`. `apps-script/Dashboard.gs` is reference source, not part of the GitHub runtime.
3. If you copy `config.js` from the package, verify `API_URL` matches the existing working Dashboard Web App `/exec` URL. It has not been changed from the v1.7.0 source ZIP.
4. Commit, let GitHub Pages update, and hard-refresh. Confirm the heading is `Requests` and footer v1.7.1.
5. Check the page with overdue or unassigned requests: the compact top notice should appear and dismiss. Verify the Priority Inbox is still horizontal.

**No Dashboard Apps Script redeployment is needed for v1.7.1** if the working v1.7.0 backend is already deployed. This ZIP contains the unchanged v1.7.0 backend only as a complete backup; do not replace your live Apps Script with it without comparing your production settings.

The Request Form and Tracker projects are unchanged. No Sheet data is altered by installing the frontend.
