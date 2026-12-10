# OSC Workspace v2.0.4 — FIRST INSTALL (complete package)

**Start here.** This is a full installation: **do not install v2.0.0, v2.0.1, v2.0.2, or v2.0.3 first.** It includes those changes, Google Apps Script mail, Google Chat feedback, and the staff-selection Receive Request modal. No Resend, no file uploads or attachments. No live system is changed by this ZIP.

## How the system works now

- **Current MCR Form (separate GitHub repository):** continues submitting to the original Form Apps Script and MCR Google Sheet. **The Form-side new-submission email/Chat upgrades are for a later release**, not implemented here.
- **Dashboard:** reads/writes Supabase as the source of truth. A separate **Dashboard Apps Script bridge** imports new Google Sheet requests, mirrors dashboard edits back to the Sheet, and sends all deliverables, received and completed emails through `MailApp`.
- **Mark Received:** staff selects **Jann Nathaniel Jaravata / Jhovhert Bogtong / Julius Benedict Ignacio / Charlyn Libao**, confirms, and atomically records assignment + exact Received At time + receipt email job. The sender is the Google account owning the Apps Script trigger. The requester must have a valid email. Google Chat is notified of the staff receipt.
- **Deliverables:** ONLY 1–12 HTTPS links per review round, no files. Requester chooses Approved or For Revision. Revisions and approvals are posted to Google Chat.
- **Complete:** after the latest approval, staff records an exact Completed At timestamp. Statistics use Received At → Completed At (not submission time).
- **Office statistics:** only completed requests are counted for office performance. Monthly view defaults to the current month; month selector and print-to-PDF reporting are provided.

## Before beginning

1. Back up the existing Dashboard GitHub repository, Dashboard Apps Script `Dashboard.gs`, and real MCR Google Sheet. Do **not** replace the separate Form/Tracker Apps Script projects.
2. **First install in staging:** Use a new Supabase project and a **copy** of the MCR Sheet, with only test requester email addresses and synthetic/approved test data. Do not send test emails to actual requesters.
3. **Security:** The no-visible-login direct-entry feature is **not safe for real requester data on public GitHub Pages without a genuine OSC-only access gateway for both the website and the API**. The Edge Function checks an authenticated JWT or, if deliberately enabled, an anonymous session. Keep `OSC_INTERNAL_LINK_MODE` disabled except within an isolated, access-controlled staging environment. Knowing the URL does not restrict who can use it.

## Step 1 — Database (SQL Editor)

Run these three files in **this exact order** in your new Supabase project. Run each once (separately):

1. `supabase/migrations/202612100001_osc_v2.sql` — request records, team table, deliverables, activity, Sheets outbox.
2. `supabase/migrations/202612100002_osc_mailapp_outbox.sql` — Google Apps Script MailApp queue and review lifecycle.
3. **`supabase/migrations/202612100003_osc_staff_receipt_mail.sql`** — receiving staff, exact receipt time and one receipt email job in a single transaction.

Afterward verify the tables `osc_requests`, `osc_deliverables`, `osc_mail_outbox`, `osc_sheet_outbox` exist, and check the SQL Editor did not report errors. If any migration fails, **stop** and fix it before continuing.

## Step 2 — Supabase Edge Function

Supabase Dashboard → Edge Functions → deploy via Editor, name **`osc-api`**. Replace all sample code with `supabase/functions/osc-api/index.ts` from THIS v2.0.4 ZIP. Disable **Verify JWT** for this mixed staff/bridge/requester endpoint: the function performs per-route authorization (staff JWT, bridge secret, review tokens) internally.

Set **Edge Functions → Secrets** (never add these to GitHub or screenshots):

| Name | Value |
| --- | --- |
| `OSC_BRIDGE_SECRET` | Your own long random string, 24+ characters; use same value in Apps Script `OSC_V2_BRIDGE_SECRET`. |
| `OSC_WEB_URL` | Full **staging** Dashboard site URL, without trailing slash. Used to construct requester review/project links. |
| `OSC_ALLOWED_ORIGINS` | Allowed browser origin, e.g. `https://panpacificu.github.io` (origin only, without path). |
| `OSC_CHAT_WEBHOOK_URL` | The existing OSC Google Chat incoming webhook URL. |
| `OSC_STAFF_NAMES` | **Optional**, comma-separated roster; defaults to Jann Nathaniel Jaravata, Jhovhert Bogtong, Julius Benedict Ignacio, Charlyn Libao. |
| `OSC_STAFF_NOTIFICATION_EMAIL` | Optional group address if feedback cannot be matched to an active `osc_staff` email. |
| `OSC_INTERNAL_LINK_MODE` | **Leave disabled** for a publicly reachable site. Anonymous access is staging-only without a gateway. |

Also verify Supabase-managed server vars `SUPABASE_URL`, server-side `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`), and public `SUPABASE_ANON_KEY` (or `SUPABASE_PUBLISHABLE_KEY`) are available to the Edge Function. **Only the public key belongs in frontend `v2-config.js`.**

**No** `RESEND_API_KEY`, `OSC_MAIL_FROM` or `OSC_MAIL_REPLY_TO` Edge Function secrets are needed. Email stays in Google Apps Script.

## Step 3 — Dashboard Google Apps Script bridge

In the **existing Dashboard Apps Script project**, add a NEW script file and paste `apps-script/OSC-Supabase-Bridge.gs` verbatim. Do not replace your original `Dashboard.gs`; this bridge contains no `doGet` or `doPost` and won't affect the old Request Form/Tracker web-app deployments.

In Dashboard Apps Script → Project Settings → Script Properties set:

| Property | Value |
| --- | --- |
| `OSC_V2_FUNCTION_URL` | `https://YOUR_PROJECT_REF.supabase.co/functions/v1/osc-api` |
| `OSC_V2_BRIDGE_SECRET` | Exact same value as `OSC_BRIDGE_SECRET` in Supabase |
| `OSC_V2_MCR_SHEET_ID` | **MCR request Sheet**, not your Facebook Posts Monitoring Sheet |
| `OSC_V2_MCR_TAB` | Exact tab name containing MCR responses |
| `OSC_V2_MAIL_REPLY_TO` | Optional reply-to address |
| `OSC_V2_MAIL_SENDER_NAME` | Optional visible sender name, such as OSC / Panpacific University |

Run these functions **manually, in order**, on your staging Sheet:

1. `oscV2Preview()` — inspect tab, headers, data counts.
2. `oscV2ImportBatch()` — import existing requests; repeat until caught up (the bridge cursor advances; duplicate RIDs are skipped).
3. `oscV2SyncOutbox()` — verify Supabase's Sheet projections update the staging copy.
4. After you test **Mark Received** on a staging request, run **`oscV2SyncMailOutbox()`**; it sends the real receipt email using `MailApp` and marks the mail queue record sent.
5. Send a test deliverable link, run `oscV2SyncMailOutbox()` again, review and submit a decision, check Google Chat, then mark Completed.
6. Only after all tests succeed run `oscV2InstallSchedule()` **once**. It schedules a one-minute polling cycle for import, Sheets mirror and mail. Stop with `oscV2StopSchedule()` if needed.

**Important:** `MailApp` emails are sent **as the Google account that installs/runs the Apps Script trigger**. Normal Google sending quotas apply. A queued email is not yet sent. A failure after mail sending but before acknowledgement may cause a duplicate on retry. Monitor the Apps Script logs and Supabase mail outbox.

## Step 4 — Frontend

In `v2-config.js` configure only the Supabase **project URL** and its **public publishable/anon key**. Keep the existing `config.js` for Facebook/SDG monitoring endpoints. Deploy these files to a **staging** GitHub Pages repository or protected host. The package includes all frontend and supporting files.

Staff direct entry without a visible login requires Supabase Auth **Anonymous Sign-Ins**, and the Edge Function's `OSC_INTERNAL_LINK_MODE=enabled`. **Do not enable it on a publicly accessible production site**; any anonymous visitor to the endpoint can then perform staff operations. Use an OSC-only access gateway protecting **both frontend and API**, or move back to individually authorized staff sign-in before handling real data.

## Step 5 — Verify the exact workflow

1. Select a new test request from Requests. Click **Mark Received**. A dialog appears with the OSC roster. Choose a staff member and confirm.
2. The project shows **Received At** and the assigned staff. The Dashboard Apps Script mail queue receives a **received_notice**; after `oscV2SyncMailOutbox()`, the requester should receive the confirmation email. The Google Sheet should receive the same assigned staff and timestamp after `oscV2SyncOutbox()`.
3. Send **HTTPS links only** in Deliverables (nothing uploads to Supabase Storage). Test Approved and For Revision paths, and verify Google Chat includes the Request ID, staff, feedback, and project link.
4. Click Complete after approval. Check **Completed At**, Google Sheet sync, staff completed counts, completed-office statistics, current-month default, month selector, and print-to-PDF report.
5. Test again: reloading an already received request must NOT offer a new receipt; duplicate email is not queued. To reassign, use Edit Request (it doesn't reset Received At).
6. Verify the separate MCR Form still submits to the existing Google Sheet. **No changes to MCR Form code are included in this release.**

## Step 6 — Production cutover only after staging verification

Back up production again and reconcile the number of requests by Tracking Number in both databases. Set the production keys and endpoints. Freeze or disable old Dashboard request-editing routes when switching to Supabase; otherwise changes will diverge. Keep original Form/Tracker/SDG tools as needed. Establish real OSC-only access to both site and API before enabling no-login staff workflows with real requester information. Test review emails, Google Chat, and report output with a staff-approved test request first.

## Troubleshooting

- **Mark Received says missing requester email:** In Edit Request, correct the email first; then reopen Mark Received.
- **No staff choices:** Check `OSC_STAFF_NAMES` if you customized it and redeploy the current v2.0.4 function.
- **No receipt email:** Run `oscV2SyncMailOutbox()` manually with the trigger account. Check Script Properties, quota, and `osc_mail_outbox.state`. Queued ≠ sent.
- **Database error `osc_receive_request` not found:** Third migration not applied; run `202612100003_osc_staff_receipt_mail.sql`.
- **Site opens directly but data won't load:** The API is correctly refusing anonymous staff access. An access-controlled environment or authenticated staff sign-in is required before enabling direct entry.
- **Google Sheet doesn't reflect assignment/time:** Run `oscV2SyncOutbox()` and confirm the correct MCR Sheet ID and tab, not the FB Monitoring Sheet.
