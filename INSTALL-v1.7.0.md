# OSC Workspace v1.7.0 — Safe Installation & First Use

## A. Backup (do this first)
1. Download the **current GitHub repository ZIP** from GitHub → Code → Download ZIP.
2. Copy your **live Dashboard Apps Script code** into a safe offline text file. Keep the script project open.
3. Save a copy of the **MCR Requests Google Sheet** (File → Make a copy). Also keep the Facebook Monitoring Sheet intact.
4. Record the existing Dashboard **Web App `/exec` URL**, the actual `CONFIG.SPREADSHEET_ID`, and `CONFIG.SHEET_NAME`. Do not paste credentials or staff/private data into a public repository.

## B. Update only the Dashboard backend
1. Open your existing *Dashboard* Apps Script project (not Form or Tracker).
2. Use `apps-script/Dashboard.gs` from this ZIP to update the Dashboard project.
3. The packaged code contains `SPREADSHEET_ID: 'PASTE_YOUR_SPREADSHEET_ID_HERE'`. **Replace that placeholder with the real ID from your current working Dashboard.gs**. Keep your correct Sheet tab name; usually `Form Responses` or `Form Responses 1`, but verify from the Sheet.
4. Keep existing Script Properties including `OSC_CHAT_WEBHOOK_URL`, `OSC_INTERN_LINK_PIN`, and `OSC_POST_IMPORT_PIN`. Never place secret PINs in GitHub `config.js`.
5. Click Save. In the function dropdown, run `setupOverhaulColumns` **once**. It adds these headers, when missing: `First Assigned At`, `Received At`, `Completed At`, `Last Updated At`. It does not fabricate historical timestamps.
6. Run `testDashboardConnection` and `testMonitoringConnection`. Confirm both work.
7. Deploy → Manage deployments → select the current Dashboard Web App → Edit → **New version** → Deploy. **Do not create a new deployment**, so the verified `/exec` URL remains unchanged.
8. Test in your browser: `[DASHBOARD_EXEC_URL]?action=getSystemCapabilities` (must report version 1.7.0) and `[DASHBOARD_EXEC_URL]?action=getRequestOverview&limit=10` (must report `success: true`). Only continue once both work.

## C. Upload complete GitHub Pages frontend
1. Open `config.js` from the ZIP. **Compare its API_URL with your current deployed Web App `/exec` URL**. Correct it if needed while preserving other settings.
2. Open the `panpacificu/osc-dashboard` GitHub repo (main branch). Upload the contents of the extracted ZIP to the **repo root**, not into another parent directory.
3. Include new files (`project.html`, `reports.html`, `dashboard-v17.js`, `project.js`, `reports.js`, `report-metrics.js`, `stats-v17.js`, `overhaul.css`, `overhaul.js`, `tools-menu.js`, `tools-menu.css`) and all existing site assets. The `apps-script/` folder is a *source copy*, not the active web app deployment.
4. GitHub Pages must publish from **main / root**. Give it time to publish, then hard refresh the dashboard (`Ctrl + Shift + R`).

## D. Test without altering production records
- Requests → priority cards and first page load; use search, statuses, pagination.
- Open a known request; confirm its ID, title, details and timestamps. **Before testing edits, use a designated harmless test request**.
- In the test request, change a harmless note, save, refresh, confirm it persisted.
- To test lifecycle: use a **designated test request** to go from not-opened → assigned/open → completed. These actions **can send real emails and webhooks**. Coordinate with OSC before running.
- Statistics → confirm totals and form availability. Avoid toggling the form unless required.
- Reports → select a date range → Generate report → Export PDF → select "Save as PDF" in the browser print dialogue. Check duration sample counts; missing historical timestamps must remain unknown.
- Floating Other tools → open SDG Explorer, Intern Tagging, Monthly Import, and Post Database. Do not run a live CSV import to test navigation.
- Existing Form and Tracker are unchanged; check that they still behave normally.

## E. Operational notes and rollback
- Dashboard priority counts calculate active, unarchived requests only; due-soon threshold is 3 calendar days.
- "Received At" means **first time Ticket becomes Open**; it is not submission time. "Completed At" means first time request is closed or marked Completed after this update. For old completed requests only `Completion Date` (day-level) may exist, so no exact hours are inferred.
- "Average Event Duration" is inclusive **calendar days** between `Start Date` and `End Date` for valid records. It is separate from staff turnaround times.
- Report export uses **browser Print → Save as PDF**, not a server-generated PDF file.
- The dashboard is optimized by loading only a compact, paginated request overview; the report page loads more data on demand.
- If anything breaks: restore the earlier GitHub files and edit the existing Apps Script deployment back to its previous version in Manage deployments (do not create a new deployment). Newly appended audit columns are non-destructive and can remain.

## Security limitations
**Not yet a secure role-based admin system.** GitHub Pages is public, hiding links does not restrict access, and existing Apps Script APIs include URL-query mutations. Until authenticated server-side permissions are introduced, limit who receives sensitive links and do not treat PIN-only controls as strong authentication. The downloadable bundle is a functional UI/analytics upgrade, not a security audit.
