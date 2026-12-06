alter table public.organization_folders
  add column parent_folder_id uuid references public.organization_folders (id) on delete cascade;

create index organization_folders_parent_folder_id_idx on public.organization_folders (parent_folder_id);
