alter table public.organization_folders
  drop constraint organization_folders_org_id_name_key;

create unique index organization_folders_org_parent_name_key
  on public.organization_folders (org_id, coalesce(parent_folder_id, '00000000-0000-0000-0000-000000000000'), name);
