create table public.files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users (id) on delete cascade,
  storage_path text not null unique,
  original_name text not null,
  size_bytes bigint not null,
  sha256_hash text not null,
  content_type text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index files_owner_id_idx on public.files (owner_id);

alter table public.files enable row level security;
