alter table public.archive_assets add column if not exists recording_id uuid references public.archive_assets(id) on delete set null;
