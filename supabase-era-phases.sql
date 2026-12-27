-- Era phases divide the songs and versions inside one era.
-- Run once in the Supabase SQL editor.

alter table public.archive_eras
  add column if not exists phases jsonb not null default '[]'::jsonb;
