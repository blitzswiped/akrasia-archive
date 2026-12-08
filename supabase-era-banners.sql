-- Run once in the Supabase SQL editor. Existing era permissions apply.
alter table public.archive_eras
  add column if not exists banner_storage_path text default '',
  add column if not exists banner_url text default '';
notify pgrst, 'reload schema';
