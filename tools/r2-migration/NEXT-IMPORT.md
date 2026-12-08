# Next BandLab import

## One-run browser backup

On Windows, run `run-bandlab-backup.cmd` from this directory. Its own Edge
window asks you to sign into BandLab once. It scans Library project cards,
opens each project's version history, and saves BandLab's **Highest 320 kbps
MP3** for every visible revision in `bandlab downloading/BandLab Backup New`.
The same folder and browser profile are reused, so interrupted runs resume.
The program saves the project description, visible version Lyrics/Notes,
collaborators, and original project cover if BandLab has one. The per-project
`backup-report.json` identifies failed revisions or unavailable source fields.

Start with a single-project trial using
`run-bandlab-backup.cmd --limit 1`, then run without `--limit` for the full
library. A metadata-only inventory is available via `--metadata-only`.
Keep the new backup and its browser profile private; neither belongs on GitHub.
This exports to local files only. Review the report and R2 dry run before
uploading anything to R2 or importing into the archive.

BandLab changes its website from time to time. If a button or page changes,
the program records a failure and keeps already downloaded revisions. The
first run has not yet been validated against a live signed-in Edge profile.

## Export requirements

- MP3 audio for every available revision. Preserve the downloaded MP3 without
  another lossy conversion; WAV/stems are not required for this backup.
- Original project notes/descriptions and revision notes where BandLab provides
  them, including line breaks and revision associations.
- Original song/project artwork downloaded as image files, plus its source URL
  and project ID. Do not depend on temporary BandLab image links alone.
- Collaborator credits as provided by BandLab: display name, username, profile
  ID/URL and contribution/role when available. Do not infer missing roles.
- Stable project/revision IDs, original titles and creation/update timestamps.

Retain raw metadata alongside each project manifest so fields can be mapped
without guessing. Report unavailable notes, covers or credits explicitly.
Treat original BandLab metadata as source information. Keep archive-authored
notes, covers, lyric edits and era assignments when refreshing an existing song.
Import preview should show the source information before any archive replacement.

`download_export.py` now consumes supplied project/revision metadata and HTTPS
MP3 download URLs. It saves the original source JSON, cover image, MP3s,
SHA-256 hashes, importer-ready manifests, and a missing-field/failure report.
It does not authenticate with BandLab or discover account projects itself.

```powershell
python tools/r2-migration/download_export.py --source "bandlab-projects.json" --output "BandLab-Backup-new"
```

Input shape is documented at the top of the script. Supply original `notes`,
`collaborators`, `coverUrl`, `revisionId`, and each revision's `mp3Url`.
The archive importer reads these metadata fields and local artwork files.
New versions receive their source notes and credits. Existing versions only
refresh provenance metadata; archive-authored fields are not overwritten.
The R2 uploader currently uploads revision audio; artwork is stored by the
archive importer. Raw metadata and downloaded backups must stay private.

Keep each new export in its own dated folder; preserve the previous backup.
The export must include project manifest.json files and the audio filenames
referenced by those manifests. Analysis folders alone are not an audio backup.

From the archive project directory, check a new export first:

```powershell
python tools/r2-migration/upload_bandlab.py --backup "PATH TO NEW BACKUP" --dry-run
```

Check project/revision counts and resolve all missing-file and hash warnings.
When the inventory is complete, upload with:

```powershell
python tools/r2-migration/upload_bandlab.py --backup "PATH TO NEW BACKUP" --workers 3
```

The existing private R2 configuration stays local. Never commit it.
Matching project/revision objects are skipped. Keep the generated migration
catalog and state file so interrupted uploads can be resumed and reviewed.
After upload, use the archive's BandLab import preview and review duplicates,
project matching and dates before importing. Existing notes, lyric edits,
artwork and era assignments must be preserved when matching old revisions.
Test a new recording and an existing edited recording on preview before production.

Preparation check: the currently mounted BandLab Backup contains no importable
manifest/audio revisions. A fresh complete export is needed before uploading.
