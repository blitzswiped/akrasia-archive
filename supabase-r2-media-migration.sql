-- Akrasia Archive: switch verified BandLab audio reads to Cloudflare R2.
--
-- This keeps storage_path intact as a rollback copy. Do not delete Supabase
-- objects until the deployed site has passed playback, seeking, mobile, and
-- live-room checks.

begin;

update public.archive_assets as asset
set file_url =
  'https://akrasia-media.angelyzyy.workers.dev/audio/bandlab/' ||
  source.source_project_id || '/' || source.source_revision_id || '.mp3'
from public.archive_source_provenance as source
where source.asset_id = asset.id
  and source.source_kind = 'bandlab'
  and asset.type = 'audio'
  and source.source_project_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  and source.source_revision_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';

commit;

-- Verification query. The migrated count should match the BandLab archive
-- revisions currently represented in archive_assets.
select count(*) as migrated_bandlab_audio
from public.archive_assets
where file_url like 'https://akrasia-media.angelyzyy.workers.dev/audio/bandlab/%';

-- Rollback if needed (run separately):
-- update public.archive_assets
-- set file_url = ''
-- where file_url like 'https://akrasia-media.angelyzyy.workers.dev/audio/bandlab/%';
