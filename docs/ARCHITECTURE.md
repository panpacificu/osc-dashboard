# OSC Workspace v2.0.4 — Architecture

See [INSTALL.md](INSTALL.md) for installation, authentication safeguards, and all steps.

**Request intake (current):** separate MCR Form → Form Apps Script → MCR Google Sheet → Dashboard Apps Script bridge → Supabase.

**Dashboard management:** GitHub-hosted frontend → Supabase `osc-api` Edge Function → authoritative `osc_requests` with activity history.

**Receipt:** modal staff selection → `osc_receive_request` transaction (assignee, Received At, activity, one `received_notice` mail job) → bridge `MailApp` → requester's receipt email; Google Sheet mirrored separately.

**Deliverables:** link-only stored in Supabase text/JSONB; mail queued for Google Apps Script with secure single-use review token. Review decision sent to Google Chat. Completed At is recorded only by final staff action.

**No Supabase Storage, no Resend.** No direct public table access; Edge Function uses server-side secret. Anonymous direct-entry must only be used behind genuine site/API access controls.
