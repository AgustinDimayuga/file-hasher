create table public.organization_folders (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (org_id, name)
);

create index organization_folders_org_id_idx on public.organization_folders (org_id);

alter table public.organization_folders enable row level security;
