create table public.organization_shared_files (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  file_id uuid not null references public.files (id) on delete cascade,
  shared_by uuid not null references public.users (id),
  created_at timestamptz not null default now(),
  unique (org_id, file_id)
);

create index organization_shared_files_org_id_idx on public.organization_shared_files (org_id);
create index organization_shared_files_file_id_idx on public.organization_shared_files (file_id);

alter table public.organization_shared_files enable row level security;
