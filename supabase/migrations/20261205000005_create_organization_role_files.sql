create table public.organization_role_files (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.organization_roles (id) on delete cascade,
  file_id uuid not null references public.files (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (role_id, file_id)
);

create index organization_role_files_role_id_idx on public.organization_role_files (role_id);
create index organization_role_files_file_id_idx on public.organization_role_files (file_id);

alter table public.organization_role_files enable row level security;
