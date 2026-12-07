alter table public.audit_log
  add column org_id uuid references public.organizations (id) on delete set null,
  add column folder_id uuid references public.organization_folders (id) on delete set null,
  add column target_user_id uuid references public.users (id) on delete set null;

create index audit_log_org_id_idx on public.audit_log (org_id);
create index audit_log_folder_id_idx on public.audit_log (folder_id);
create index audit_log_target_user_id_idx on public.audit_log (target_user_id);
