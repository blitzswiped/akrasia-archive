"""Download a supplied BandLab metadata export into importer-ready manifests.

Input: {"projects":[{"bandLabProjectId":"...", "projectTitle":"...",
"notes":"...", "coverUrl":"https://...", "collaborators":[],
"revisions":[{"revisionId":"...", "mp3Url":"https://..."}]}]}.
This consumes supplied metadata; it does not log into or enumerate BandLab.
"""
import argparse
import hashlib
import json
import re
import urllib.parse
import urllib.request
from pathlib import Path


def token(value):
    result = re.sub(r'[^a-zA-Z0-9_-]', '-', str(value or '')).strip('-')[:120]
    if not result:
        raise ValueError('A project or revision is missing its stable ID')
    return result


def download(url, target, kind):
    if urllib.parse.urlsplit(url).scheme != 'https':
        raise ValueError('Downloads require HTTPS')
    request = urllib.request.Request(url, headers={'User-Agent': 'AkrasiaBackup/1.0'})
    with urllib.request.urlopen(request, timeout=90) as response:
        if urllib.parse.urlsplit(response.url).scheme != 'https':
            raise ValueError('Download redirected away from HTTPS')
        mime = response.headers.get_content_type()
        limit = 50 * 1024**2 if kind == 'cover' else 750 * 1024**2
        if kind == 'cover' and mime not in {'image/jpeg','image/png','image/gif','image/webp','image/avif'}:
            raise ValueError('Artwork response is not a supported image')
        temporary = target.with_suffix(target.suffix + '.part')
        digest = hashlib.sha256()
        count = 0
        try:
            with temporary.open('wb') as output:
                while chunk := response.read(1024 * 1024):
                    count += len(chunk)
                    if count > limit:
                        raise ValueError('Download exceeded the size limit')
                    digest.update(chunk)
                    output.write(chunk)
            if not count:
                raise ValueError('Download was empty')
            if kind == 'audio':
                with temporary.open('rb') as audio:
                    header = audio.read(3)
                if not (header == b'ID3' or (len(header) >= 2 and header[0] == 255 and header[1] & 224 == 224)):
                    raise ValueError('Audio is not an MP3; no automatic lossy conversion was performed')
            temporary.replace(target)
        finally:
            temporary.unlink(missing_ok=True)
    return digest.hexdigest(), count, mime


def save_json(path, value):
    temporary = path.with_suffix('.json.tmp')
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding='utf-8')
    temporary.replace(path)


def export_project(project, destination):
    folder = destination / token(project.get('bandLabProjectId'))
    folder.mkdir(parents=True, exist_ok=True)
    # Raw metadata remains local alongside the exact source descriptions/credits.
    save_json(folder / 'source-metadata.json', project)
    manifest = dict(project)
    manifest['backupFormat'] = 'mp3 with original BandLab metadata'
    manifest['revisions'] = []
    errors = []
    if project.get('coverUrl'):
        try:
            _, _, mime = download(project['coverUrl'], folder / 'cover-image', 'cover')
            extension = {'image/jpeg':'jpg','image/png':'png','image/gif':'gif','image/webp':'webp','image/avif':'avif'}[mime]
            filename = 'cover.' + extension
            (folder / 'cover-image').replace(folder / filename)
            manifest['coverFilename'] = filename
        except Exception as error:
            errors.append('cover: ' + type(error).__name__)
    for index, revision in enumerate(project.get('revisions') or [], 1):
        try:
            revision_id = token(revision.get('revisionId'))
            filename = revision_id + '.mp3'
            sha, size, _ = download(revision.get('mp3Url') or '', folder / filename, 'audio')
            record = dict(revision)
            record.update(finalFilename=filename, sha256=sha, fileSizeBytes=size,
                          verificationStatus='verified', revisionNumber=revision.get('revisionNumber') or index)
            manifest['revisions'].append(record)
        except Exception as error:
            errors.append('revision ' + str(index) + ': ' + type(error).__name__)
        save_json(folder / 'manifest.json', manifest)
    missing = [key for key in ('notes','coverUrl','collaborators') if not project.get(key)]
    save_json(folder / 'export-report.json', {'downloadedRevisions':len(manifest['revisions']), 'missingSourceFields':missing, 'errors':errors})
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    source = json.loads(args.source.read_text(encoding='utf-8-sig'))
    projects = source.get('projects')
    if not isinstance(projects, list) or not projects:
        parser.error('Source must contain a nonempty projects list')
    if args.output.exists():
        parser.error('Choose a new output folder to preserve previous backups')
    # Validate identities before writing or downloading anything.
    ids = [token(project.get('bandLabProjectId')) for project in projects]
    if len(set(ids)) != len(ids):
        parser.error('Duplicate project IDs')
    args.output.mkdir(parents=True)
    failures = 0
    for project in projects:
        errors = export_project(project, args.output)
        failures += len(errors)
        print('project completed; download failures:', len(errors))
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
