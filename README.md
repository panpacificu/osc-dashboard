# OSC Workspace v2.0.5 — Classic Dashboard & Intake Grouping

**Full first-install package based on v2.0.4.** Retains Supabase, Google Sheets synchronization, Google Apps Script MailApp, approval/revision review pages and Google Chat notifications.

## Corrected dashboard
- Restored the v1.7.1.1 layout, compact full-width Priority Inbox rows, familiar KPIs, table, filters, footer and floating tools menu.
- **Priority Inbox = unassigned or genuinely pending receipt** (not simply overdue). Automatically hides when empty.
- **Database defaults to Ongoing**: assigned and already-received requests, plus historical assigned requests explicitly marked Ongoing/review even if their verified receipt timestamp was never recorded. No historical receipt times are manufactured.
- Overdue active projects display in the Overdue KPI and (when ongoing) database; they do not enter Priority Inbox solely for being overdue.
- Tabs for Ongoing, All requests, Pending receipt, Completed, Archived. Search, staff/status filters and pagination are preserved.
- Data fetching uses the `list` action in the Supabase `osc-api` Edge Function; no schema migration is needed for this update.

## Updating an existing v2.0.4 deployment
1. **Back up** your deployed Edge Function and GitHub repo before changing them.
2. Deploy the included updated `supabase/functions/osc-api/index.ts` **into the existing function named `osc-api`**. Keep all secrets and `Verify JWT` settings as currently configured. Confirm its URL ends in `/functions/v1/osc-api`.
3. Upload the **frontend patch** files `index.html`, `dashboard-v2.js`, `overhaul.css`, `v2-dashboard-restore.css` to the **root** of the existing `osc-dashboard` GitHub repo. Preserve `v2-config.js` configured for your Supabase project, and preserve `config.js` for SDG tools.
4. Refresh with Ctrl + Shift + R. Open Ongoing, Pending receipt, Completed and All requests to verify groupings.
5. No changes to Supabase SQL, Google Apps Script bridge, the MCR Form, or monitoring tools are needed.

**Security:** Direct entry enabled on a public GitHub Pages site exposes request information and staff actions to anyone with access. Turn off `OSC_INTERNAL_LINK_MODE` for production until a real OSC-only access control protects the API and site. A hidden URL is not secure access control.

### Files
- `docs/UPDATE-v2.0.5.md` — full deployment/test instructions.
- `docs/INSTALL.md` — original first-install instructions (v2.0.4 base, for new environments).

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
