# OSC Workspace v1.7.1.1 — Compact Priority Inbox Rows

Complete v1.7.1 application with a small **frontend-only** fix.

## What changed
- Priority Inbox now displays **one full-width request per horizontal row**, stacked vertically.
- Compact rows (about 60 px on desktop) show status, title, request ID / office, due date, assignee and an open chevron.
- On phones, requests remain in a normal vertical list, **not cards or sideways scrolling**.
- The dashboard, project pages, statistics, reports, import, SDG tagging, Post Database, and APIs are otherwise unchanged.

## Versions / deployment
- Frontend version **v1.7.1.1**.
- `apps-script/Dashboard.gs` remains the **v1.7.0 backend**, included only as a backup/reference.
- This fix **does not** require Apps Script deployment, new Script Properties, or Sheet changes.

See `INSTALL-v1.7.1.1.md`.
