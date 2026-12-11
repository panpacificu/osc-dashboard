# OSC Workspace v2.0.6 — Automatic Receipt Email & Original Google Chat Card

**Patch for v2.0.5 installations.** All existing Supabase tables, Google Sheet integration, and request records remain unchanged. No SQL migration, no reimport, and no new email service.

## Fixes
- Restores the **original OSC Google Chat Request Received card** with Requester, Requesting Office, Request Type, Requested Output(s), Date Needed, Assigned Staff, and an OPEN OSC DASHBOARD button.
- The card is posted immediately after Supabase records the receipt. It no longer claims the receipt email is only queued; Google Chat posting and email delivery are separate events.
- Receipt emails continue to be created **once** in the Supabase mail outbox by the existing `osc_receive_request` database function; no duplicated mail jobs.
- The Google Apps Script one-minute automatic scheduler now **processes email FIRST**. It then imports new sheet rows and mirrors staff updates. Email is not instantaneous: normally processed on the next scheduled execution (~1 minute), subject to quotas, permissions, failures and Google trigger latency.
- Adds safe `oscV2CheckAutomaticSchedule()` diagnostic to show whether the scheduler exists without sending mail.

## Upgrade steps
1. **Back up** your existing `osc-api` Edge Function and `OSC-Supabase-Bridge.gs` (not `Dashboard.gs`).
2. In Supabase **Edge Functions**, edit/redeploy the code in `supabase/functions/osc-api/index.ts` to the **existing slug `osc-api`**. Do not deploy under an auto-generated slug; confirm the URL ends `/functions/v1/osc-api`. Keep your existing settings/secrets.
3. In the **existing OSC Dashboard** Google Apps Script project, replace the contents of `OSC-Supabase-Bridge.gs` with the updated `apps-script/OSC-Supabase-Bridge.gs`. Do not replace `Dashboard.gs` or edit the MCR Form Apps Script.
4. Run **`oscV2CheckAutomaticSchedule()`** and review the Execution log. If `installed:false`, run **`oscV2InstallSchedule()` once** as the intended OSC sender account, and approve its Google permissions. Run `oscV2CheckAutomaticSchedule()` again; it should report `installed:true`.
5. A receipt email queued **before** you enabled the trigger may still be pending. To send existing queued messages **now** through your Google account, run `oscV2SyncMailOutbox()` once *only after verifying that the pending recipients are intended*. This will send ALL available queued emails, not just one test request.
6. In Supabase **Table Editor → osc_mail_outbox**, filter `kind = received_notice` and find the corresponding request through `request_id`. After `MailApp` sends and the bridge acknowledges, the email row should have `state = sent` and `sent_at` populated. A `pending` job means it is not yet sent, `sending` is in progress/lease, `failed` needs investigation.
7. Test a **new test request**: Mark Received → choose staff → Google Chat should display the rich card immediately → Google Apps Script should automatically send acknowledgement shortly afterward. Verify in the Gmail Sent folder for the trigger owner, Apps Script **Executions**, and the Supabase mail-outbox. Test Google Chat separately because it is not proof of email delivery.

## What you DON'T need to change
- No SQL, Supabase secrets, `v2-config.js`, GitHub frontend files, or Google Sheet reimport.
- Your separate MCR Form and Tracker remain untouched.
- Your existing Google Chat webhook URL stays as the `OSC_CHAT_WEBHOOK_URL` Edge Function secret.
- Your existing `OSC_V2_BRIDGE_SECRET` remains the same.

## Troubleshooting
- **Chat card not showing**: Confirm the function slug and deployment code, `OSC_CHAT_WEBHOOK_URL` secret, and check function Logs. Rich cards are supported for incoming Google Chat webhooks.
- **No email after a few minutes**: Verify `oscV2CheckAutomaticSchedule()` returns installed true; check Apps Script Executions for errors, `MailApp` quotas, and the mailbox of the account owning the trigger. `state = pending` indicates the sender has not accepted the email yet.
- **Email still pending despite a scheduled trigger**: Run `oscV2SyncMailOutbox()` with a **synthetic/test record** or after confirming real recipients, then inspect the Execution log. If you run it manually, it sends queued mail immediately and is not merely a preview.
- **Duplicate delivery risk**: If MailApp accepts an email but the bridge loses its subsequent acknowledgment, a retry can cause a duplicate; check Sent and outbox state before repeated manual runs.
- **Old card posted for requests already received**: Existing notifications won't be resent. The new card applies to subsequent staff receipt actions; don't reset Received At or duplicate requests to force a test.

**Security:** Current anonymous direct entry on public GitHub Pages permits access to real OSC request data and management operations by anyone who visits. Protect both site and API before continuing production operations. A private-looking URL is not access control.
