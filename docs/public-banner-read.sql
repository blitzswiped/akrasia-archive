-- Optional, manual review only. No data or schema migration.
-- Requires the existing supabase-era-banners.sql and archive_eras RLS.
-- Use ONLY if a public reference in the era-banners folder fails for visitors.
-- Check that every affected object was intended to be public before applying.
begin;
do $policy$
begin
  if not exists (
    select 1 from pg_policies where schemaname='storage' and tablename='objects'
      and policyname='akrasia public era banner read'
  ) then
    create policy "akrasia public era banner read" on storage.objects
      for select to anon, authenticated using (
        bucket_id='archive-assets'
        and name like 'era-banners/%'
        and exists (
          select 1 from public.archive_eras e
          where e.visibility='public' and e.banner_storage_path=storage.objects.name
        )
      );
  end if;
end $policy$;
commit;
-- To reverse only this policy, if added by the statement above
-- drop policy if exists "akrasia public era banner read" on storage.objects;
