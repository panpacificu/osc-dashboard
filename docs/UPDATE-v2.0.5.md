# v2.0.5 deployment — restoring the v1.7 dashboard

This is a **presentation + request-list classification update**, not a database migration.

## Before you change anything
- Export or save your currently deployed `osc-api` Edge Function source.
- Back up your GitHub repository. Do not delete any other files.
- Do **not** rerun Supabase SQL migrations, re-import the Sheet, or overwrite `Dashboard.gs`.

## A. Supabase Edge Function (required)
1. Supabase Dashboard → Edge Functions → **osc-api** → Code/Edit.
2. Replace its code with **`supabase/functions/osc-api/index.ts`** in this ZIP. Deploy it to the **existing `osc-api` function**.
3. Confirm the URL ends in `/functions/v1/osc-api` and the preflight still returns HTTP 204.
4. Leave the function's `Verify JWT` and secrets as configured. You do not need new secrets.

## B. GitHub frontend (required)
Replace/add **only** these files at the repository root:
- `index.html` (replace)
- `dashboard-v2.js` (replace)
- `overhaul.css` (add/replace; it is the actual v1.7.1.1 stylesheet)
- `v2-dashboard-restore.css` (add)

Keep your working `v2-config.js`, including the real Supabase URL and publishable key, and keep `config.js` for the other OSC tools. Do not upload any secret, bridge key, Chat webhook, or service-role key to GitHub.

The main page references `v2.css`, `v2-core.js`, and your existing other tools; **do not delete those**.

## C. Validate
1. Open the public/staging dashboard; force refresh with Ctrl + Shift + R.
2. Verify that Priority Inbox includes **only** pending intake: unassigned requests or assigned requests in a pending state that have not been received.
3. Verify that already-running assigned requests (including historic Ongoing entries) stay in Ongoing database; an overdue date alone does not put them in Priority Inbox.
4. Check that the Priority Inbox disappears when no items qualify.
5. Test the Pending receipt, All requests, Completed and Archived tabs, staff filter, search and pagination.
6. Open a Project Page via a Priority row and an Ongoing database row; verify Mark Received, links-only Deliverables, review and completion still work as before.
7. Check Google Sheets bridge sync and MailApp with safe test data only. No change to their code is required.

## Important historical-data note
The v2 import does not invent `Received At`. Some previously assigned requests have a legacy `status='Ongoing'` but no verified receipt timestamp. They remain in the Ongoing list as historic ongoing work, and the blank receipt time stays blank. A previously assigned but `Pending` request without a receipt time still goes into Priority Inbox.

## Rollback
Restore the backed-up `osc-api` code and the previous `index.html` and `dashboard-v2.js`. The database was not migrated or modified by this UI update.

## Security
`OSC_INTERNAL_LINK_MODE=enabled` permits anonymous staff operations and is unsafe for real requester records on publicly reachable GitHub Pages. Keep testing isolated and add real access control before production use.
