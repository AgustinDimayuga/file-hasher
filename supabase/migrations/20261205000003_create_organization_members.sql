create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  role_id uuid not null references public.organization_roles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (org_id, user_id)
);

create index organization_members_org_id_idx on public.organization_members (org_id);
create index organization_members_user_id_idx on public.organization_members (user_id);
create index organization_members_role_id_idx on public.organization_members (role_id);

alter table public.organization_members enable row level security;
