-- Mark archive recordings unavailable without deleting them.
-- Run once in the Supabase SQL editor. Existing rows stay available.

alter table public.archive_assets
  add column if not exists unavailable boolean not null default false;
