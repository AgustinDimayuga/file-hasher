create table public.organization_roles (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  can_manage_members boolean not null default false,
  can_grant_file_access boolean not null default false,
  created_at timestamptz not null default now(),
  unique (org_id, name)
);

create index organization_roles_org_id_idx on public.organization_roles (org_id);

alter table public.organization_roles enable row level security;
