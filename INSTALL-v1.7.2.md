# OSC Workspace v1.7.2 — Safe upgrade instructions

**Release:** Efficiency Statistics + historical completion-time estimates (8:00 AM).  
**Starting point:** v1.7.1.1 with compact, full-width Priority Inbox rows.  
**No changes to:** Request Form Apps Script, Tracker Apps Script, Facebook Monitoring Sheet, intern PINs, and Chat webhook settings.

## 0. Read this before updating

- **The package is not deployed automatically.** Your live Apps Script and GitHub files are unchanged until you install it.
- **The packaged `apps-script/Dashboard.gs` contains `SPREADSHEET_ID: 'PASTE_YOUR_SPREADSHEET_ID_HERE'`.** Copy your real value from your live Dashboard code into the replacement before saving. The MCR Sheet tab name must also match your own working project.
- **The packaged `config.js` contains the last known URL, not a verified current production endpoint.** Keep your live working `config.js`, and edit only `APP_VERSION`, `LAST_UPDATED`, and optionally `CHANGELOG`. Never replace a correct API URL with a guess.
- **Make an independent Drive copy of the MCR spreadsheet** (File → Make a copy), and copy the live Dashboard.gs somewhere safe. The backfill function also makes a hidden Sheet backup, but a separate Drive copy is recommended.
- **The 8:00 AM values are estimates, not historical facts.** Each new estimated value is tagged in the added `Completion Time Source` field. Reports distinguish estimated from other timestamps.
- Check Apps Script **Project Settings → Time zone**. For the default 08:00 Philippine time rule, set **Asia/Manila (GMT+08:00)**. This is not the same as configuring the browser timezone.

## 1. Update the existing Dashboard Apps Script project

1. Open the **existing OSC Dashboard Apps Script** project, not the separate Form or Tracker projects.
2. Back up the existing `.gs` file.
3. Replace its Dashboard source with `apps-script/Dashboard.gs` from this ZIP.
4. Restore your **actual** MCR `CONFIG.SPREADSHEET_ID` and **exact** `CONFIG.SHEET_NAME`. Preserve any local configuration and staff profile customizations you rely on.
5. Keep Script Properties, including `OSC_CHAT_WEBHOOK_URL`, `OSC_INTERN_LINK_PIN`, and `OSC_POST_IMPORT_PIN`.
6. Save. In the function selector, run **`setupOverhaulColumns`**. It ensures the audit columns, including new `Completion Time Source`.
7. Run `testDashboardConnection` and `testMonitoringConnection`. If anything fails, stop and resolve before deployment.

## 2. Preview historical completed dates (nothing is written)

1. From the Apps Script function selector, run **`previewHistoricalCompletionBackfill`**.
2. Open **Executions / Execution log**. Inspect the JSON output: `eligible`, `alreadyTimestamped`, `missingDate`, `unparseableDate`, and `beforeSubmission`.
3. **Eligibility rule:** A request must be completed/closed, lack `Completed At`, and have an unambiguous `Completion Date`. Dates that would create an 8:00 AM timestamp earlier than the original submission are **skipped**.
4. Existing `Completed At` values and original `Completion Date` values are **never overwritten**.
5. If unexpected values appear, do **not** proceed. Verify the date column contents and spreadsheet timezone first.

## 3. Apply the one-time backfill (controlled, reversible)

1. Confirm the independent spreadsheet backup from step 0 exists and the preview matches expectations.
2. From the Apps Script function selector, run **`applyHistoricalCompletionBackfill`**. This is an **editor-only administrative function**, not a public web API action.
3. The script copies the current MCR sheet to a hidden tab named `MCR Backfill Backup ...` before changing any eligible rows.
4. It writes `Completed At = original Completion Date + 08:00` and `Completion Time Source = Estimated — 08:00 from Completion Date` for each eligible completed row. No other columns are changed.
5. Run `previewHistoricalCompletionBackfill` again. `eligible` should now be zero, apart from rows that were skipped due to ambiguity or conflict. Running Apply again skips previously stamped rows.
6. To undo: use the independent backup or the hidden `MCR Backfill Backup ...` tab, and restore only the `Completed At` and `Completion Time Source` cells you want restored. **Do not restore the entire workbook blindly if new requests have arrived meanwhile.**

## 4. Deploy the backend

1. Apps Script → **Deploy → Manage deployments**.
2. Select the **existing Dashboard** web app → pencil **Edit** → **New version** → Deploy.
3. **Do not create a separate deployment**: preserving the existing deployment preserves the production `/exec` URL.
4. Verify `[YOUR_DASHBOARD_EXEC]?action=getSystemCapabilities` indicates `version: "1.7.2"` and `efficiencyStatistics: true`.
5. Verify `[YOUR_DASHBOARD_EXEC]?action=getEfficiencyStatistics&period=all` responds with `success: true` and staff/offices/stats structures.

## 5. Install GitHub frontend

1. Extract `OSC-Dashboard-v1.7.2-COMPLETE-Efficiency-Statistics-Completion-Backfill.zip`.
2. Upload all frontend files to the root of `panpacificu/osc-dashboard` (`main`). Do not put them inside another parent folder.
3. **Keep your production `config.js` API_URL.** If using the packaged version, compare before committing.
4. Ensure the newly added **`efficiency.css`** is uploaded along with **`statistics.html`** and **`stats-v17.js`**.
5. Do not upload the Apps Script source into your Form or Tracker projects.
6. Commit and open `https://panpacificu.github.io/osc-dashboard/statistics.html`.

## 6. Production verification checklist

- Requests: the compact vertical Priority Inbox from v1.7.1.1 still works.
- Statistics: counts, employee completed-task totals, offices, breakdown charts, and period filters load.
- Statistics: `Estimated at 8:00 AM` correctly reflects historical backfills; averages show sample sizes.
- Reports: Generate Report → **Export PDF** → browser print dialog → Save as PDF; verify the output.
- Report CSV: `Completion Time Source` appears beside `Completed At`.
- Project page: an estimated completion shows a visible warning, and audit values remain read-only.
- Form toggle and floating tools (SDG Tagging, Import, Facebook Post Database) still work.
- Do not test closing an actual request unless appropriate: completion actions can send emails and Chat notifications.

## Important definitions

- **Submission → completion:** total elapsed calendar time between submitted timestamp and `Completed At`; includes 08:00 estimates unless explicitly labeled non-estimated.
- **Submission → received:** time until request is opened in the OSC Dashboard; this is not a verified human read receipt.
- **Received → completion:** workflow duration (requires both dates).
- **On-time:** compares the completion day to the requested `Date Needed` day; no fabricated hour-level SLA.
- **Event duration:** inclusive number of days from event `Start Date` to `End Date`; not the employee's worked hours.
- **Period filter on Statistics:** by *request submission date*. This is a cohort view. For a report by completion date, use Reports → Date applies to → Completion date.
- **Per-employee tasks completed:** count of requests assigned to that employee that have been marked completed; it is not timesheet/work-hours tracking.

## Rollback

Restore the previous GitHub frontend and edit your **existing** Apps Script deployment back to its previous version. For the historical backfill specifically, the independent MCR Sheet copy and hidden backup preserve previous data. Reverting deployed code does not automatically revert data written in the Sheet.

## Security

No new authentication is included. GitHub Pages remains public and the Apps Script API inherits its existing access controls. Do not interpret this UI update as role-based security. The backfill is only callable from the authorized Apps Script editor.
