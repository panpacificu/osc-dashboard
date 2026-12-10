# OSC Workspace v2.0.4 — Staging acceptance checks

- [ ] SQL migrations 001, 002, **003** applied, in order; Edge Function deploys.
- [ ] `oscV2Preview` uses copied MCR Sheet, not Facebook monitoring data.
- [ ] `oscV2ImportBatch` imports without duplicate Tracking Numbers.
- [ ] Priority inbox remains one compact list; no Requests page login prompt in staging after authorized direct-entry setup.
- [ ] **Mark Received** opens staff dropdown with four selectable names.
- [ ] Receipt save records chosen `assigned_to` and exact `received_at` together.
- [ ] A **single `received_notice`** email job is in Supabase outbox.
- [ ] `oscV2SyncMailOutbox` sends received confirmation through Google Apps Script `MailApp`.
- [ ] Repeat receipt attempt rejected; do not send a duplicate notice.
- [ ] Reassignment via Edit Request does not change `received_at`.
- [ ] Google Sheet mirrors assignment, status and Received At.
- [ ] Deliverables accept HTTPS links only; Apps Script sends Approved/For Revision email.
- [ ] Requester revision text and approval trigger the existing Google Chat webhook.
- [ ] Completion requires latest review approval, records Completed At and queues Google Apps Script closing email.
- [ ] Statistics: requesting offices count **completed only**, current month selected by default, month selector works, employee finished tasks retained, PDF print works.
- [ ] Original separate OSC MCR Form and Tracker continue unchanged.
- [ ] Production access plan protects **both** the frontend and Supabase API before any real requester data/direct entry.
