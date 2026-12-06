create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index organizations_owner_id_idx on public.organizations (owner_id);

alter table public.organizations enable row level security;
