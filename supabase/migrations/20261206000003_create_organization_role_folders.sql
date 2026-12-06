create table public.organization_role_folders (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.organization_roles (id) on delete cascade,
  folder_id uuid not null references public.organization_folders (id) on delete cascade,
  can_manage boolean not null default false,
  created_at timestamptz not null default now(),
  unique (role_id, folder_id)
);

create index organization_role_folders_role_id_idx on public.organization_role_folders (role_id);
create index organization_role_folders_folder_id_idx on public.organization_role_folders (folder_id);

alter table public.organization_role_folders enable row level security;
