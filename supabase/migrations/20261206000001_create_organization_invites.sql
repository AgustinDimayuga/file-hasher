create table public.organization_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  invited_user_id uuid not null references public.users (id) on delete cascade,
  role_id uuid not null references public.organization_roles (id) on delete cascade,
  invited_by uuid not null references public.users (id),
  created_at timestamptz not null default now(),
  unique (org_id, invited_user_id)
);

create index organization_invites_org_id_idx on public.organization_invites (org_id);
create index organization_invites_invited_user_id_idx on public.organization_invites (invited_user_id);

alter table public.organization_invites enable row level security;
