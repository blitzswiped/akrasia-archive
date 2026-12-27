-- Keep line breaks in song descriptions so notes can use more than one paragraph.
-- Run once in the Supabase SQL editor. This replaces the archive check that was
-- stripping every control character, including newlines, from song descriptions.

create or replace function public.validate_archive_asset()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.title := btrim(regexp_replace(coalesce(new.title,''), '[[:cntrl:]<>]', '', 'g'));
  new.filename := btrim(regexp_replace(coalesce(new.filename,''), '[[:cntrl:]<>]', '', 'g'));
  new.project_key := lower(btrim(regexp_replace(coalesce(new.project_key,''), '[[:cntrl:]<>]', '', 'g')));
  new.world_title := btrim(regexp_replace(coalesce(new.world_title,''), '[[:cntrl:]<>]', '', 'g'));
  if coalesce(new.version,'') ~* '^v0*[0-9]{1,12}$' then
    new.version := 'v' || (substring(new.version from 2)::bigint)::text;
  end if;
  new.asset_role := coalesce(nullif(new.asset_role,''),'version');
  new.object_style := coalesce(nullif(new.object_style,''),'case');
  new.credits := coalesce(new.credits,'[]'::jsonb);
  new.source_kind := '';
  new.source_project_id := '';
  new.source_revision_id := '';
  new.source_sha256 := '';
  new.source_url := '';
  new.source_metadata := '{}'::jsonb;
  new.source_synced_at := null;
  new.mood_color := coalesce(nullif(new.mood_color,''),'#ffffff');
  new.world_summary := left(regexp_replace(coalesce(new.world_summary,''), E'[\\x01-\\x08\\x0B\\x0C\\x0E-\\x1F]', '', 'g'), 4000);
  new.notes := left(coalesce(new.notes,''), 12000);
  new.synced_lyrics := left(coalesce(new.synced_lyrics,''), 40000);
  if char_length(new.title) not between 1 and 120
     or char_length(new.filename) > 260
     or char_length(new.project_key) > 100
     or char_length(new.world_title) > 120
     or char_length(new.source_kind) > 40
     or char_length(new.source_project_id) > 180
     or char_length(new.source_revision_id) > 180
     or char_length(coalesce(new.version,'')) > 24
     or char_length(coalesce(new.mood,'')) > 32 then
    raise exception 'invalid archive metadata length';
  end if;
  if new.type not in ('audio','image','video','text') then raise exception 'invalid archive type'; end if;
  if new.asset_role !~ '^(version|visual|note|artifact)$' then raise exception 'invalid archive role'; end if;
  if new.object_style not in ('case','notebook','tape','contact-sheet') then raise exception 'invalid object style'; end if;
  if new.source_kind not in ('','bandlab') then raise exception 'invalid archive source'; end if;
  if new.source_sha256 <> '' and new.source_sha256 !~ '^[A-F0-9]{64}$' then raise exception 'invalid source hash'; end if;
  if jsonb_typeof(new.source_metadata) <> 'object' or octet_length(new.source_metadata::text) > 16000 then raise exception 'invalid source metadata'; end if;
  if new.mood_color !~ '^#[0-9A-Fa-f]{6}$' then new.mood_color := '#ffffff'; end if;
  if jsonb_typeof(coalesce(new.credits,'[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(new.credits,'[]'::jsonb)) > 80 then raise exception 'invalid credits'; end if;
  if coalesce(new.file_url,'') <> '' and new.file_url !~ '^https://' then raise exception 'invalid file url'; end if;
  if coalesce(new.cover_url,'') <> '' and new.cover_url !~ '^https://' then raise exception 'invalid cover url'; end if;
  if coalesce(new.source_url,'') <> '' and new.source_url !~ '^https://' then raise exception 'invalid source url'; end if;
  return new;
end;
$$;
