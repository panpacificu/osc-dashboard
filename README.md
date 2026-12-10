# OSC Workspace v2.0.4 — Complete first-install package

**Install v2.0.4 directly from v1.7.x.** Skip v2.0.0–v2.0.3. A single combined codebase with three database migrations, one Supabase Edge Function, Dashboard Apps Script bridge, and GitHub frontend.

**START HERE:** [`docs/INSTALL.md`](docs/INSTALL.md).

## Included
- Supabase main request database + Google Sheets synchronized mirror (existing separate Form still submits to Google Sheets).
- **Receive Request staff dropdown** with four OSC staff choices (configurable via `OSC_STAFF_NAMES`).
- An exact Received At timestamp and one Google Apps Script receipt-email job created in the same database transaction.
- Only Google Apps Script `MailApp` emails: receipt, link-only deliverables, completed notice, optional staff feedback. **No Resend and no file storage.**
- Requester Approved / For Revision flow with Google Chat webhook alerts and staff completion action.
- Statistics including requests, completed office requests, staff accomplishments and monthly selection; PDF via print.
- Compact Requests interface, existing Facebook/SDG tools retained.

The **MCR Form's initial-submission confirmation email and Chat webhook automation is planned for a later, separate Form release**. No changes to the Form or Tracker projects are included.

**Security:** The no-login direct-entry mode is for isolated, access-controlled staging only until both site and API have an OSC-only access gateway. Never assume a GitHub Pages URL is private. Nothing in the ZIP is deployed automatically.
