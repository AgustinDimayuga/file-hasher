create table public.file_permissions (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.files (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  granted_by uuid not null references public.users (id),
  created_at timestamptz not null default now(),
  unique (file_id, user_id)
);

create index file_permissions_user_id_idx on public.file_permissions (user_id);
create index file_permissions_file_id_idx on public.file_permissions (file_id);

alter table public.file_permissions enable row level security;
