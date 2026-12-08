"""Back up BandLab project revisions through BandLab's own download buttons.

Run with ``python bulk_bandlab_export.py --output PATH``. A separate Edge window
opens for sign-in on the first run. This never reads browser passwords or sends
the resulting backup to the archive. Run again to resume interrupted downloads.
"""
import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, urljoin, urlparse

try:
    from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout
except ImportError:
    sys.exit("Install the browser helper first: python -m pip install playwright")

ROOT = "https://www.bandlab.com"
LIBRARY = ROOT + "/library/projects/recent"
UUID = re.compile(r"^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$", re.I)


def write_json(path, data):
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(path)


def get_json(path, default):
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def digest_file(path):
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def valid_mp3(path):
    if not path.exists() or path.stat().st_size < 1024:
        return False
    with path.open("rb") as source:
        head = source.read(3)
    return head == b"ID3" or len(head) > 1 and head[0] == 255 and head[1] & 224 == 224


def song_links(page):
    return page.locator('a[href^="/songs/"]').evaluate_all("""nodes =>
      [...new Map(nodes.map(a => [a.getAttribute('href'),
      {url: a.href, title: a.textContent.trim()}])).values()]
      .filter(x => /^\\/songs\\/[0-9a-f-]{36}$/.test(new URL(x.url).pathname))""")


def discover(page, inventory_path):
    inventory = get_json(inventory_path, {})
    page.goto(LIBRARY, wait_until="domcontentloaded")
    try:
        page.locator('a[href^="/songs/"]').first.wait_for(timeout=20000)
    except PlaywrightTimeout:
        print("Sign into BandLab in the Edge window. Waiting for your Library…", flush=True)
        page.wait_for_url(re.compile(r"bandlab.com/library"), timeout=300000)
        page.goto(LIBRARY)
        page.locator('a[href^="/songs/"]').first.wait_for(timeout=30000)
    stable = 0
    for _ in range(250):
        before = len(inventory)
        for entry in song_links(page):
            ident = entry["url"].split("/songs/")[-1]
            if UUID.fullmatch(ident):
                inventory.setdefault(ident, {"bandLabProjectId": ident, "projectTitle": entry["title"], "url": entry["url"]})
        write_json(inventory_path, inventory)
        page.mouse.wheel(0, 2400)
        page.wait_for_timeout(550)
        at_bottom = page.evaluate("window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 120")
        stable = stable + 1 if before == len(inventory) and at_bottom else 0
        if stable >= 5:
            break
    print(f"Found {len(inventory)} projects in Library.", flush=True)
    return inventory


def history_url(page, project):
    page.goto(LIBRARY, wait_until="domcontentloaded")
    link = page.locator(f'a[href="/songs/{project["bandLabProjectId"]}"]').first
    if not link.count():
        # The library loads recent entries progressively. Scroll until this card appears.
        for _ in range(250):
            page.mouse.wheel(0, 2400)
            page.wait_for_timeout(400)
            if link.count():
                break
    if not link.count():
        raise RuntimeError("Project card was not found in Library")
    card = link.locator('xpath=ancestor::*[.//button[@aria-label="More actions"]][1]')
    card.get_by_role("button", name="More actions").click()
    href = card.get_by_role("link", name=re.compile("View Project History")).get_attribute("href", timeout=5000)
    if not href:
        raise RuntimeError("BandLab did not show a project history link")
    return urljoin(ROOT, href)


def revision_rows(page):
    rows = page.locator('a[href*="revId="]').evaluate_all("""nodes =>
      [...new Map(nodes.map(a => {
        let u = new URL(a.href);
        let id = u.searchParams.get('revId');
        return [id, {revisionId:id, trackUrl:u.href,
          revisionLabel:a.textContent.trim(),
          sourceRow:a.closest('.project-history-entry')?.innerText?.trim() || ''}];
      })).values()].filter(x => x.revisionId && /^[0-9a-f-]{36}$/i.test(x.revisionId))""")
    return rows


def project_metadata(page, project, folder):
    ident = project["bandLabProjectId"]
    page.goto(f"{ROOT}/song/{ident}/edit", wait_until="domcontentloaded")
    page.get_by_role("textbox", name="Description").wait_for(timeout=20000)
    notes = page.get_by_role("textbox", name="Description").input_value()
    cover_url = page.locator("img.form-field-upload-picture-img").first.evaluate(
        "img => img.currentSrc || img.srcset?.split(',')[0]?.trim().split(' ')[0] || ''")
    data = {"notes": notes, "coverUrl": cover_url if "/users/" not in cover_url else "",
            "collaborators": []}
    if data["coverUrl"]:
        try:
            response = page.context.request.get(data["coverUrl"], timeout=30000)
            mime = response.headers.get("content-type", "").split(";")[0]
            extension = {"image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp",
                         "image/gif": ".gif", "image/avif": ".avif"}.get(mime)
            if not response.ok or not extension or len(response.body()) > 50 * 1024 * 1024:
                raise RuntimeError("Cover response was not a supported image")
            cover = folder / ("original-cover" + extension)
            cover.write_bytes(response.body())
            data["coverFilename"] = cover.name
        except Exception as error:
            data["coverError"] = str(error)
    page.goto(f"{ROOT}/song/{ident}/edit/collaborators", wait_until="domcontentloaded")
    page.get_by_role("heading", name="Collaborators", exact=True).wait_for(timeout=20000)
    data["collaborators"] = page.locator("article a[href^='/']").evaluate_all("""nodes =>
      [...new Map(nodes.filter(a => /^\\/[a-z0-9_.-]+$/i.test(a.getAttribute('href')||'') &&
      a.textContent.trim()).reverse().map(a => [a.getAttribute('href'),
      {name:a.textContent.trim().replace(/^@/,''),username:a.getAttribute('href').slice(1),url:a.href}])).values()]
      .filter(x => !['/library','/discover','/feed','/dashboard'].includes(new URL(x.url).pathname))""")
    return data


def revision_notes(page):
    page.locator('a.tab-nav-item', has_text="Lyrics/Notes").click()
    return "\n\n".join(page.locator('main [style*="white-space: pre-wrap"]').all_text_contents()).strip()


def download_revision(page, item, folder):
    page.goto(item["trackUrl"], wait_until="domcontentloaded")
    button = page.get_by_role("button", name="Download").first
    button.wait_for(timeout=20000)
    item["lyricsAndNotes"] = revision_notes(page)
    item["notes"] = item["lyricsAndNotes"]
    button.click()
    dialog = page.get_by_role("complementary").filter(has=page.get_by_role("heading", name="Download"))
    dialog.wait_for(timeout=10000)
    if "320kbps" not in dialog.inner_text().lower():
        raise RuntimeError("320 kbps MP3 option was not found")
    choices = dialog.get_by_role("button").all()
    if len(choices) < 5:
        raise RuntimeError("BandLab download dialog changed; inspect it before downloading")
    with page.expect_download(timeout=120000) as pending:
        choices[1].click()  # MP3 Highest 320kbps is second after WAV.
    download = pending.value
    target = folder / (item["revisionId"] + ".mp3")
    temporary = folder / (item["revisionId"] + ".mp3.part")
    download.save_as(str(temporary))
    if not valid_mp3(temporary):
        temporary.unlink(missing_ok=True)
        raise RuntimeError("Downloaded audio failed MP3 validation")
    temporary.replace(target)
    return target


def backup_project(page, project, destination, inventory_path, metadata_only):
    ident = project["bandLabProjectId"]
    folder = destination / ident
    folder.mkdir(parents=True, exist_ok=True)
    if not project.get("historyUrl"):
        project["historyUrl"] = history_url(page, project)
        inventory = get_json(inventory_path, {})
        inventory[ident] = project
        write_json(inventory_path, inventory)
    page.goto(project["historyUrl"], wait_until="domcontentloaded")
    page.locator('a[href*="revId="]').first.wait_for(timeout=20000)
    rows = revision_rows(page)
    if not rows:
        raise RuntimeError("No saved revisions were shown in project history")
    details = page.locator('body').inner_text()
    (folder / "project-history.txt").write_text(details, encoding="utf-8")
    manifest_path = folder / "manifest.json"
    manifest = get_json(manifest_path, {})
    existing = {x["revisionId"]: x for x in manifest.get("revisions", [])}
    metadata_error = ""
    try:
        metadata = project_metadata(page, project, folder)
    except Exception as error:
        metadata_error = str(error)
        metadata = {key: manifest.get(key, default) for key, default in
                    (("notes", ""), ("coverUrl", ""), ("collaborators", []))}
    manifest.update({"bandLabProjectId": ident, "projectTitle": project["projectTitle"],
                     "sourceUrl": project["historyUrl"], "backupFormat": "BandLab MP3 Highest 320kbps",
                     "capturedAt": datetime.now(timezone.utc).isoformat(),
                     "revisions": list(existing.values())})
    manifest.update(metadata)
    # Keep the visible version history alongside structured source metadata.
    manifest["revisions"] = []
    failures = []
    for number, row in enumerate(rows, 1):
        rid = row["revisionId"]
        item = dict(existing.get(rid, {}))
        item.update(row)
        item["revisionNumber"] = len(rows) - number + 1
        target = folder / f"{rid}.mp3"
        if valid_mp3(target):
            item.update(finalFilename=target.name, fileSize=target.stat().st_size,
                        sha256=digest_file(target), verificationStatus="verified")
            if "lyricsAndNotes" not in item and not metadata_only:
                page.goto(item["trackUrl"], wait_until="domcontentloaded")
                page.get_by_role("button", name="Download").first.wait_for(timeout=20000)
                item["lyricsAndNotes"] = revision_notes(page)
                item["notes"] = item["lyricsAndNotes"]
        elif not metadata_only:
            try:
                target = download_revision(page, item, folder)
                item.update(finalFilename=target.name, fileSize=target.stat().st_size,
                            sha256=digest_file(target), verificationStatus="verified")
                print(f"  saved version {number}/{len(rows)}", flush=True)
            except Exception as error:
                failures.append({"revisionId": rid, "error": str(error)})
                print(f"  failed version {number}/{len(rows)}: {error}", flush=True)
        manifest["revisions"].append(item)
        write_json(manifest_path, manifest)
    write_json(folder / "backup-report.json", {"failures": failures,
        "missingOriginalNotes": not bool(metadata["notes"]),
        "missingOriginalCover": not bool(metadata.get("coverFilename")),
        "metadataError": metadata_error,
        "note": "Project description, cover, collaborators and visible version Lyrics/Notes captured where available. Lyrics and notes share BandLab's field."})
    return len(rows), len(failures)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True, help="Private local backup folder")
    parser.add_argument("--limit", type=int, default=0, help="First N projects for a trial run")
    parser.add_argument("--metadata-only", action="store_true", help="Discover projects and versions without audio downloads")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    profile = args.output / ".bandlab-browser-profile"
    inventory_path = args.output / "project-inventory.json"
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch_persistent_context(str(profile), channel="msedge",
            headless=False, accept_downloads=True)
        page = browser.pages[0] if browser.pages else browser.new_page()
        page.set_default_timeout(12000)
        try:
            inventory = discover(page, inventory_path)
            selected = list(inventory.values())[:args.limit or None]
            total = failed = 0
            for index, project in enumerate(selected, 1):
                print(f"[{index}/{len(selected)}] {project['projectTitle']}", flush=True)
                try:
                    count, errors = backup_project(page, project, args.output, inventory_path, args.metadata_only)
                    total += count
                    failed += errors
                except Exception as error:
                    failed += 1
                    print(f"  project failed: {error}", flush=True)
            print(f"Finished: {len(selected)} projects, {total} versions seen, {failed} failures.")
            print(f"Backup: {args.output.resolve()}")
        finally:
            browser.close()


if __name__ == "__main__":
    main()
