create type public.audit_event_type as enum (
  'login_success',
  'login_failed',
  'upload',
  'download',
  'download_denied',
  'integrity_failure',
  'share_granted',
  'share_revoked',
  'file_updated',
  'file_deleted'
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  event_type public.audit_event_type not null,
  user_id uuid references public.users (id) on delete set null,
  file_id uuid references public.files (id) on delete set null,
  detail jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_user_id_idx on public.audit_log (user_id);
create index audit_log_file_id_idx on public.audit_log (file_id);
create index audit_log_created_at_idx on public.audit_log (created_at);

alter table public.audit_log enable row level security;
