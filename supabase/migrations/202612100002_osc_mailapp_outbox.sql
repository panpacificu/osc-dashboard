-- OSC Workspace v2.0.3 — email through EXISTING Dashboard Google Apps Script MailApp.
-- Run AFTER 202612100001_osc_v2.sql, once, in your STAGING Supabase project.
-- No Resend service or credentials; email HTML and review links are stored as TEXT/JSONB.

create table if not exists public.osc_mail_outbox (
  id bigserial primary key,
  kind text not null check (kind in ('deliverables','completed_notice','staff_feedback')),
  request_id uuid not null references public.osc_requests(id) on delete cascade,
  deliverable_id uuid unique references public.osc_deliverables(id) on delete cascade,
  recipient_email text not null,
  subject text not null,
  html_body text not null,
  state text not null default 'pending' check (state in ('pending','sending','sent','failed')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  lease_token uuid,
  leased_until timestamptz,
  last_error text not null default '',
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  constraint osc_mail_deliverable_link check (kind <> 'deliverables' or deliverable_id is not null)
);
create index if not exists idx_osc_mail_pending on public.osc_mail_outbox (state, available_at, created_at);
alter table public.osc_mail_outbox enable row level security;
revoke all on public.osc_mail_outbox from anon, authenticated;

alter table public.osc_requests drop constraint if exists osc_requests_review_status_check;
alter table public.osc_requests add constraint osc_requests_review_status_check
 check (review_status in ('not_sent','pending_delivery','delivery_failed','awaiting_review','approved','revision_requested'));

-- Claim one due job atomically for a MailApp poller. A five-minute lease makes
-- a crashed Apps Script sender retryable; Google does NOT offer exactly-once email.
create or replace function public.osc_claim_mail_outbox()
returns jsonb language plpgsql security definer set search_path='' as $$
declare job public.osc_mail_outbox%rowtype;
begin
  -- A sender can crash after its eighth attempt without posting an ACK.
  -- Mark exhausted expired leases failed so staff can see and retry them.
  update public.osc_mail_outbox set state='failed',last_error='MailApp attempt lease expired; manual retry required',
    lease_token=null,leased_until=null
    where state='sending' and leased_until<now() and attempts>=8;
  update public.osc_requests r set status='Review Email Failed',review_status='delivery_failed'
    where review_status='pending_delivery' and completed_at is null
      and exists (select 1 from public.osc_mail_outbox m where m.request_id=r.id
        and m.kind='deliverables' and m.state='failed'
        and m.deliverable_id=(select d.id from public.osc_deliverables d
          where d.request_id=r.id order by d.created_at desc,d.id desc limit 1));
  select * into job from public.osc_mail_outbox
  where ((state='pending' and available_at<=now()) or (state='sending' and leased_until<now()))
    and attempts<8
  order by created_at, id
  limit 1 for update skip locked;
  if not found then return null; end if;
  update public.osc_mail_outbox set
     state='sending',attempts=attempts+1,lease_token=gen_random_uuid(),leased_until=now()+interval '5 minutes',last_error=''
  where id=job.id returning * into job;
  return jsonb_build_object('id',job.id,'lease_token',job.lease_token,
   'kind',job.kind,'recipient_email',job.recipient_email,'subject',job.subject,'html_body',job.html_body);
end $$;

-- An ACK marks a review link usable ONLY after Google MailApp accepted the email.
-- Failed jobs retry with backoff; after eight attempts the Project page can retry.
create or replace function public.osc_ack_mail_outbox(p_id bigint,p_lease uuid,p_success boolean,p_error text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare job public.osc_mail_outbox%rowtype;
begin
  select * into job from public.osc_mail_outbox where id=p_id for update;
  if not found or job.state<>'sending' or job.lease_token is distinct from p_lease
    then raise exception 'Mail receipt does not match active claim'; end if;
  if p_success then
    update public.osc_mail_outbox
      set state='sent',sent_at=now(),lease_token=null,leased_until=null,last_error=''
      where id=p_id;
    if job.kind='deliverables' then
      update public.osc_deliverables set sent_at=now(),expires_at=now()+interval '14 days'
        where id=job.deliverable_id and sent_at is null;
      update public.osc_requests set status='For Review',review_status='awaiting_review'
        where id=job.request_id and review_status='pending_delivery' and completed_at is null
        and job.deliverable_id=(select d.id from public.osc_deliverables d
          where d.request_id=job.request_id order by d.created_at desc,d.id desc limit 1);
      insert into public.osc_activity(request_id,actor,event_type,summary)
        values (job.request_id,'Google Apps Script','deliverables_sent','Review email sent through OSC Google Apps Script');
    end if;
    return jsonb_build_object('state','sent');
  end if;
  if job.attempts>=8 then
    update public.osc_mail_outbox set state='failed',last_error=left(coalesce(p_error,''),200),
      lease_token=null,leased_until=null where id=p_id;
    if job.kind='deliverables' then
      update public.osc_requests set review_status='delivery_failed',status='Review Email Failed'
        where id=job.request_id and review_status='pending_delivery' and completed_at is null
        and job.deliverable_id=(select d.id from public.osc_deliverables d
          where d.request_id=job.request_id order by d.created_at desc,d.id desc limit 1);
    end if;
    return jsonb_build_object('state','failed');
  end if;
  update public.osc_mail_outbox
    set state='pending',available_at=now()+interval '10 minutes',last_error=left(coalesce(p_error,''),200),
        lease_token=null,leased_until=null where id=p_id;
  return jsonb_build_object('state','pending');
end $$;

-- Guard against an old review round when a newer version is queued or has sent.
-- Reject before email delivery has been confirmed by MailApp.
create or replace function public.osc_submit_review(p_token_hash text,p_decision text,p_feedback text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  r public.osc_deliverables%rowtype;
  latest_id uuid;
  current_status text;
  already_completed boolean;
begin
  if p_decision not in ('approved','revision') then raise exception 'Invalid response'; end if;
  if p_decision='revision' and length(btrim(coalesce(p_feedback,'')))<5
    then raise exception 'Please provide revision instructions (at least 5 characters)'; end if;
  select * into r from public.osc_deliverables where token_hash=p_token_hash for update;
  if not found then raise exception 'Review link not found'; end if;
  if r.sent_at is null or r.expires_at<now() then raise exception 'Review link expired or unavailable'; end if;
  if r.decision<>'pending' then raise exception 'This link has already been used'; end if;
  select (completed_at is not null),review_status into already_completed,current_status
    from public.osc_requests where id=r.request_id for update;
  if already_completed then raise exception 'This request has already been completed'; end if;
  if current_status<>'awaiting_review' then raise exception 'This review round is not awaiting feedback'; end if;
  select id into latest_id from public.osc_deliverables
    where request_id=r.request_id order by created_at desc,id desc limit 1;
  if latest_id is distinct from r.id then raise exception 'A newer review request is available'; end if;
  update public.osc_deliverables set decision=p_decision,feedback=left(btrim(coalesce(p_feedback,'')),5000),
    decided_at=now() where id=r.id;
  update public.osc_requests set
    review_status=case when p_decision='approved' then 'approved' else 'revision_requested' end,
    status=case when p_decision='approved' then 'For Final Approval' else 'Revision Requested' end
    where id=r.request_id and completed_at is null;
  insert into public.osc_activity(request_id,actor,event_type,summary)
    values (r.request_id,'requester',p_decision,case when p_decision='approved'
      then 'Deliverables approved for final staff action' else left(coalesce(p_feedback,''),500) end);
  return jsonb_build_object('request_id',r.request_id,'decision',p_decision,'recipient_email',r.recipient_email,
    'feedback',left(coalesce(p_feedback,''),5000));
end $$;

revoke all on function public.osc_claim_mail_outbox() from public,anon,authenticated;
revoke all on function public.osc_ack_mail_outbox(bigint,uuid,boolean,text) from public,anon,authenticated;
revoke all on function public.osc_submit_review(text,text,text) from public,anon,authenticated;
grant execute on function public.osc_claim_mail_outbox() to service_role;
grant execute on function public.osc_ack_mail_outbox(bigint,uuid,boolean,text) to service_role;
grant execute on function public.osc_submit_review(text,text,text) to service_role;
