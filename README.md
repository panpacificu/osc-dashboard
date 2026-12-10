# OSC Workspace — v1.7.0 Major Overhaul

A **complete, replaceable GitHub Pages repository**, built from the last v1.6.4.2 package, with updated Dashboard Apps Script source.

## What's changed
- **Requests** (`index.html`) — fast paginated API, priority cards, due-soon/overdue/review inbox, and searchable database.
- **Project page** (`project.html`) — every request opens separately with grouped details, edit mode, action buttons, and audit timeline.
- **Statistics** (`statistics.html`) — request overview, breakdowns and public form availability control.
- **Reports** (`reports.html`) — website-based filterable request report with PDF export (browser print/save as PDF), CSV detail export, and duration metrics.
- **Other tools** — floating launcher for `sdg.html`, `post-sdg-desk.html`, `import-posts.html`, `post-database.html`. Old request-based `facebook-posts.html` remains paused.
- **Backend** (`apps-script/Dashboard.gs`) — `getRequestOverview`, `getRequestDetail`, `getReportData`, `getSystemCapabilities`; 4 lifecycle timestamp columns; preserves existing status/email/webhook and Facebook monitoring APIs.

## Do not overwrite credentials or break live services
1. Keep the **working Dashboard Apps Script spreadsheet ID** and sheet-tab name. The packaged `Dashboard.gs` intentionally has `PASTE_YOUR_SPREADSHEET_ID_HERE` because GitHub sources do not include the private working ID.
2. Keep the **working `config.js` API_URL**. The source URL is carried over from the latest package, but confirm it against Manage deployments. Never guess URL assignment.
3. Only update **Dashboard.gs**. Do not change separate **Form.gs** or **Tracker.gs**.
4. Do not manually fill historical audit timestamps. Report samples skip missing dates.
5. GitHub Pages is public, and some existing API mutations use JSONP GET. Hiding admin links is not authorization. **Authenticated server-side permissions remain necessary before public deployment with sensitive data.**

## Files
- `index.html`, `dashboard-v17.js`, `overhaul.css`, `overhaul.js`, `config.js`
- `project.html`, `project.js`
- `statistics.html`, `stats-v17.js`
- `reports.html`, `reports.js`, `report-metrics.js`
- `tools-menu.js`, `tools-menu.css`
- Existing social monitoring and SDG pages and assets, `apps-script/Dashboard.gs`

See `INSTALL-v1.7.0.md` for step-by-step and testing/rollback.
