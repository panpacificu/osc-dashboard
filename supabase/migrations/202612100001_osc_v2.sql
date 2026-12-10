-- OSC Workspace v2.0.0. Run only in a new/staging Supabase project first.
-- Supabase is authoritative. Google Sheets receives an idempotent projection via outbox.
create extension if not exists pgcrypto;

create table if not exists public.osc_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  role text not null check (role in ('admin','staff')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.osc_requests (
  id uuid primary key default gen_random_uuid(),
  rid text not null unique check (length(rid) between 3 and 40),
  sheet_row integer,
  requester_email text not null default '',
  requester_name text not null default '',
  office text not null default '',
  title text not null default 'Untitled request',
  request_type text not null default '',
  request_summary text not null default '',
  assigned_to text not null default '',
  status text not null default 'Pending',
  review_status text not null default 'not_sent' check (review_status in ('not_sent','awaiting_review','approved','revision_requested')),
  date_needed date,
  event_start date,
  event_end date,
  submitted_at timestamptz not null default now(),
  received_at timestamptz,
  completed_at timestamptz,
  completion_source text not null default '',
  archived boolean not null default false,
  original_values jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint osc_completion_after_received check (completed_at is null or received_at is null or completed_at >= received_at)
);
create index if not exists idx_osc_requests_worklist on public.osc_requests (archived, status, date_needed);
create index if not exists idx_osc_requests_dates on public.osc_requests (submitted_at desc);
create index if not exists idx_osc_requests_assignee on public.osc_requests (assigned_to);
create index if not exists idx_osc_requests_office on public.osc_requests (office);

create table if not exists public.osc_deliverables (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.osc_requests(id) on delete cascade,
  recipient_email text not null,
  sent_by uuid not null references auth.users(id),
  links jsonb not null,
  message text not null default '',
  token_hash text not null unique,
  expires_at timestamptz not null,
  sent_at timestamptz,
  decision text not null default 'pending' check (decision in ('pending','approved','revision')),
  feedback text not null default '',
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_osc_deliverables_req on public.osc_deliverables (request_id, created_at desc);

create table if not exists public.osc_activity (
  id bigserial primary key,
  request_id uuid not null references public.osc_requests(id) on delete cascade,
  actor text not null,
  event_type text not null,
  summary text not null default '',
  happened_at timestamptz not null default now()
);
create index if not exists idx_osc_activity_req on public.osc_activity (request_id, happened_at desc);

create table if not exists public.osc_sheet_outbox (
  id bigserial primary key,
  request_id uuid not null unique references public.osc_requests(id) on delete cascade,
  revision bigint not null default 1,
  state text not null default 'pending' check (state in ('pending','done')),
  attempts integer not null default 0,
  last_error text not null default '',
  updated_at timestamptz not null default now()
);
create index if not exists idx_osc_outbox_pending on public.osc_sheet_outbox (state, updated_at) where state='pending';

create or replace function public.osc_touch_and_queue() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;
create or replace function public.osc_queue_sheet_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.osc_sheet_outbox as outbox(request_id, state)
  values (new.id, 'pending')
  on conflict (request_id) do update set
    revision=outbox.revision+1,
    state='pending', last_error='', updated_at=now();
  return new;
end $$;
drop trigger if exists osc_requests_touch on public.osc_requests;
create trigger osc_requests_touch before update on public.osc_requests
for each row execute function public.osc_touch_and_queue();
drop trigger if exists osc_requests_outbox on public.osc_requests;
create trigger osc_requests_outbox after insert or update on public.osc_requests
for each row execute function public.osc_queue_sheet_sync();

-- One-time, single-use email review decision; row lock prevents duplicate responses.
create or replace function public.osc_submit_review(p_token_hash text, p_decision text, p_feedback text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.osc_deliverables%rowtype;
  latest_id uuid;
  already_completed boolean;
begin
  if p_decision not in ('approved','revision') then raise exception 'Invalid response'; end if;
  if p_decision='revision' and length(btrim(coalesce(p_feedback,''))) < 5 then
    raise exception 'Please provide revision instructions (at least 5 characters)';
  end if;
  select * into r from public.osc_deliverables where token_hash=p_token_hash for update;
  if not found then raise exception 'Review link not found'; end if;
  if r.sent_at is null or r.expires_at < now() then raise exception 'Review link expired or unavailable'; end if;
  if r.decision <> 'pending' then raise exception 'This link has already been used'; end if;
  select (completed_at is not null) into already_completed from public.osc_requests where id=r.request_id for update;
  if already_completed then raise exception 'This request has already been completed'; end if;
  select id into latest_id from public.osc_deliverables
    where request_id=r.request_id and sent_at is not null order by sent_at desc, id desc limit 1;
  if latest_id <> r.id then raise exception 'A newer review request is available'; end if;
  update public.osc_deliverables set decision=p_decision, feedback=left(btrim(coalesce(p_feedback,'')),5000), decided_at=now() where id=r.id;
  update public.osc_requests set
     review_status=case when p_decision='approved' then 'approved' else 'revision_requested' end,
     status=case when p_decision='approved' then 'For Final Approval' else 'Revision Requested' end
  where id=r.request_id and completed_at is null;
  insert into public.osc_activity(request_id,actor,event_type,summary)
    values(r.request_id,'requester',p_decision,case when p_decision='approved' then 'Deliverables approved for final staff action' else left(coalesce(p_feedback,''),500) end);
  return jsonb_build_object('request_id',r.request_id,'decision',p_decision,'recipient_email',r.recipient_email,'feedback',left(coalesce(p_feedback,''),5000));
end $$;
revoke all on function public.osc_submit_review(text,text,text) from public, anon, authenticated;
grant execute on function public.osc_submit_review(text,text,text) to service_role;

-- No client-side table access. Staff operations pass through the Edge Function.
alter table public.osc_staff enable row level security;
alter table public.osc_requests enable row level security;
alter table public.osc_deliverables enable row level security;
alter table public.osc_activity enable row level security;
alter table public.osc_sheet_outbox enable row level security;
revoke all on public.osc_staff,public.osc_requests,public.osc_deliverables,public.osc_activity,public.osc_sheet_outbox from anon, authenticated;

-- Staff onboarding (after creating user via Supabase Authentication):
-- insert into public.osc_staff(user_id,email,display_name,role)
-- values ('AUTH_USER_UUID','person@panpacificu.edu.ph','Display Name','admin');
