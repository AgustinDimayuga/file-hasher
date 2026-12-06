alter table public.organization_shared_files
  add column folder_id uuid references public.organization_folders (id) on delete set null;

create index organization_shared_files_folder_id_idx on public.organization_shared_files (folder_id);
