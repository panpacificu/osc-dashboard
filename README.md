# OSC Workspace v1.7.2 — Efficiency Statistics + Completion Date Backfill

Built on the v1.7.1.1 compact Priority Inbox release. Full GitHub Pages repository plus one updated Dashboard Apps Script source file.

## What's new

- Rebuilt `statistics.html` to prioritize measurable operational performance without long explanatory copy.
- One compact backend request, `getEfficiencyStatistics`, powers staff/office counts, completed work per employee, open work, on-time delivery, request types, monthly trend, and turnaround metrics.
- Period filters for all time, this year, this month, last 90 days, and a custom date range (based on request submission date).
- Added an **estimated completion timestamp** workflow for historical completed records with a recorded date but no exact time. Estimates use **08:00 in Asia/Manila**, never overwrite existing `Completed At`, and carry provenance in new `Completion Time Source` column.
- One-time administrator-only functions `previewHistoricalCompletionBackfill` (read-only) and `applyHistoricalCompletionBackfill` (copies hidden backup first). Stops when an estimate would occur before the submission timestamp.
- Updated reports with per-employee completed tasks, completed requests per office, estimated-vs-non-estimated turnaround comparisons, expanded data-quality notes and printable A4 PDF export through the browser.
- Project pages display the provenance warning for estimated completion timestamps.
- Retains the existing Request Form, Tracker, MCR workflows, compact Priority Inbox, floating tools, Facebook post monitoring, SDG Tagging and Meta CSV Import.

## Installation

Read **`INSTALL-v1.7.2.md`** in full. **Back up and dry-run before applying the migration.** Keep your working `config.js` URL and restore the actual MCR spreadsheet ID in Dashboard.gs. Use the **existing** Apps Script web app deployment — New version, not New deployment.

## Testing status

- JavaScript syntax validated for the new Apps Script and browser modules.
- Simulated backfill tested: eligible, already-timestamped, invalid/earlier-than-submission, backup creation, re-run idempotence, 08:00 PHT.
- Statistics dashboard tested at desktop and mobile sizes with simulated data, without horizontal document overflow.
- Reports tested in the browser and printed to sample A4 PDF.
- Not tested against production: no live GitHub, Apps Script, or MCR Sheet changes were made.

## Notes on accuracy

Historical `08:00 AM` values are **assumptions for reporting**, not evidence of when a request was actually completed. This release deliberately preserves that distinction. Event-duration and request-turnaround averages refer to different quantities. Completion rates by staff measure request counts, not hours of effort.
