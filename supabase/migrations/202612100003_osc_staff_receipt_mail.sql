-- OSC Workspace v2.0.4 — exact staff receipt and acknowledgement email via Google Apps Script.
-- FIRST INSTALL ORDER: 202612100001 -> 202612100002 -> 202612100003.
-- For already installed v2.0.3, run only this third migration. No Resend.
-- A staff member's single Receive action commits assignment, receipt time,
-- history and MailApp queue in ONE database transaction.

alter table public.osc_mail_outbox drop constraint if exists osc_mail_outbox_kind_check;
alter table public.osc_mail_outbox add constraint osc_mail_outbox_kind_check
  check (kind in ('deliverables','completed_notice','staff_feedback','received_notice'));

-- Prevent second acknowledgement jobs for the same request (even if code retries).
create unique index if not exists idx_osc_receipt_notice_once
  on public.osc_mail_outbox(request_id) where kind='received_notice';

create or replace function public.osc_receive_request(
  p_rid text, p_assigned_to text, p_actor text, p_subject text, p_html text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  rec public.osc_requests%rowtype;
  receipt_time timestamptz;
begin
  select * into rec from public.osc_requests where rid=p_rid for update;
  if not found then raise exception 'Request not found'; end if;
  if rec.completed_at is not null then raise exception 'Request is already completed'; end if;
  if rec.received_at is not null then
    return jsonb_build_object('already_received',true,'received_at',rec.received_at,
      'assigned_to',rec.assigned_to,'mail_queued',false);
  end if;
  if length(btrim(coalesce(p_assigned_to,'')))=0 then raise exception 'Select the receiving staff member'; end if;
  if rec.requester_email is null or rec.requester_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    raise exception 'Requester email is missing or invalid';
  end if;
  if length(btrim(coalesce(p_subject,'')))=0 or length(btrim(coalesce(p_html,'')))=0 then
    raise exception 'Receipt email content missing';
  end if;

  update public.osc_requests
    set assigned_to=btrim(p_assigned_to), received_at=now(), status='Ongoing'
    where id=rec.id returning received_at into receipt_time;

  insert into public.osc_activity(request_id,actor,event_type,summary)
    values (rec.id,left(p_actor,250),'received',
      left('Staff marked the request received and assigned it to ' || btrim(p_assigned_to),1000));

  insert into public.osc_mail_outbox(kind,request_id,recipient_email,subject,html_body)
    values ('received_notice',rec.id,rec.requester_email,left(p_subject,240),
      replace(p_html,'%%OSC_RECEIVED_AT%%',
        to_char(receipt_time AT TIME ZONE 'Asia/Manila','FMMonth DD, YYYY HH12:MI AM')));

  return jsonb_build_object('already_received',false,'received_at',receipt_time,
    'assigned_to',btrim(p_assigned_to),'mail_queued',true);
end $$;

revoke all on function public.osc_receive_request(text,text,text,text,text)
  from public,anon,authenticated;
grant execute on function public.osc_receive_request(text,text,text,text,text) to service_role;
