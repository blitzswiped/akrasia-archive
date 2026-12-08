#!/usr/bin/env python3
"""Resumable, verified BandLab backup uploader for Cloudflare R2.

The original backup is read-only. Objects are keyed by BandLab project and
revision IDs so title changes and visible version renumbering cannot duplicate
media in R2.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import datetime as dt
import hashlib
import hmac
import json
import mimetypes
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable


DEFAULT_BACKUP = Path(__file__).resolve().parents[2] / "bandlab downloading" / "BandLab Backup"
TOOL_VERSION = "1.0.0"
PRINT_LOCK = threading.Lock()

for stream in (sys.stdout, sys.stderr):
    try:
        stream.reconfigure(errors="backslashreplace")
    except (AttributeError, OSError):
        pass


@dataclass(frozen=True)
class Revision:
    project_id: str
    project_title: str
    revision_id: str
    revision_number: str
    file_path: Path
    expected_sha256: str

    @property
    def object_key(self) -> str:
        suffix = self.file_path.suffix.lower() or ".bin"
        return (
            "audio/bandlab/"
            f"{safe_id(self.project_id)}/{safe_id(self.revision_id)}{suffix}"
        )


def safe_id(value: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "-", str(value or "").strip())
    return cleaned.strip("-.") or "unknown"


def load_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for raw in path.read_text(encoding="utf-8-sig").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def config_value(env_file: dict[str, str], name: str, default: str = "") -> str:
    return os.environ.get(name, "").strip() or env_file.get(name, "").strip() or default


def atomic_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(
        json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    os.replace(temporary, path)


def discover_revisions(backup: Path) -> tuple[list[Revision], list[str]]:
    revisions: list[Revision] = []
    warnings: list[str] = []
    seen: set[tuple[str, str]] = set()

    for manifest_path in sorted(backup.rglob("manifest.json")):
        try:
            manifest = json.loads(manifest_path.read_text(encoding="utf-8-sig"))
        except Exception as exc:
            warnings.append(f"invalid manifest: {manifest_path}: {exc}")
            continue

        project_id = str(manifest.get("bandLabProjectId") or "").strip()
        project_title = str(manifest.get("projectTitle") or manifest_path.parent.name)
        if not project_id:
            warnings.append(f"missing project id: {manifest_path}")
            continue

        for item in manifest.get("revisions") or []:
            revision_id = str(item.get("revisionId") or "").strip()
            filename = str(item.get("finalFilename") or "").strip()
            if not revision_id or not filename:
                warnings.append(
                    f"missing revision identity or filename: {manifest_path}"
                )
                continue

            identity = (project_id, revision_id)
            if identity in seen:
                warnings.append(
                    f"duplicate manifest identity skipped: {project_id}/{revision_id}"
                )
                continue
            seen.add(identity)

            file_path = manifest_path.parent / filename
            if not file_path.is_file():
                warnings.append(f"missing source file: {file_path}")
                continue

            revisions.append(
                Revision(
                    project_id=project_id,
                    project_title=project_title,
                    revision_id=revision_id,
                    revision_number=str(item.get("revisionNumber") or ""),
                    file_path=file_path,
                    expected_sha256=str(item.get("sha256") or "").strip().lower(),
                )
            )

    return revisions, warnings


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        while chunk := handle.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def signing_key(secret: str, date: str, region: str, service: str) -> bytes:
    date_key = hmac.new(("AWS4" + secret).encode(), date.encode(), hashlib.sha256).digest()
    region_key = hmac.new(date_key, region.encode(), hashlib.sha256).digest()
    service_key = hmac.new(region_key, service.encode(), hashlib.sha256).digest()
    return hmac.new(service_key, b"aws4_request", hashlib.sha256).digest()


class R2Client:
    def __init__(
        self, account_id: str, access_key: str, secret_key: str, bucket: str
    ) -> None:
        self.access_key = access_key
        self.secret_key = secret_key
        self.bucket = bucket
        self.host = f"{account_id}.r2.cloudflarestorage.com"
        self.endpoint = f"https://{self.host}"

    def request(
        self,
        method: str,
        key: str,
        payload: bytes = b"",
        extra_headers: dict[str, str] | None = None,
    ) -> tuple[int, dict[str, str]]:
        now = dt.datetime.now(dt.timezone.utc)
        amz_date = now.strftime("%Y%m%dT%H%M%SZ")
        date_stamp = now.strftime("%Y%m%d")
        payload_hash = hashlib.sha256(payload).hexdigest()
        canonical_uri = urllib.parse.quote(
            f"/{self.bucket}/{key}", safe="/-_.~"
        )

        headers = {
            "host": self.host,
            "x-amz-content-sha256": payload_hash,
            "x-amz-date": amz_date,
        }
        for name, value in (extra_headers or {}).items():
            headers[name.lower()] = str(value).strip()

        signed_names = ";".join(sorted(headers))
        canonical_headers = "".join(
            f"{name}:{headers[name]}\n" for name in sorted(headers)
        )
        canonical_request = "\n".join(
            [
                method,
                canonical_uri,
                "",
                canonical_headers,
                signed_names,
                payload_hash,
            ]
        )
        scope = f"{date_stamp}/auto/s3/aws4_request"
        string_to_sign = "\n".join(
            [
                "AWS4-HMAC-SHA256",
                amz_date,
                scope,
                hashlib.sha256(canonical_request.encode()).hexdigest(),
            ]
        )
        signature = hmac.new(
            signing_key(self.secret_key, date_stamp, "auto", "s3"),
            string_to_sign.encode(),
            hashlib.sha256,
        ).hexdigest()
        headers["authorization"] = (
            "AWS4-HMAC-SHA256 "
            f"Credential={self.access_key}/{scope},"
            f"SignedHeaders={signed_names},Signature={signature}"
        )

        request = urllib.request.Request(
            self.endpoint + canonical_uri,
            data=payload if method not in {"GET", "HEAD"} else None,
            headers=headers,
            method=method,
        )
        try:
            with urllib.request.urlopen(request, timeout=180) as response:
                return response.status, {k.lower(): v for k, v in response.headers.items()}
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                return 404, {k.lower(): v for k, v in exc.headers.items()}
            body = exc.read(1000).decode("utf-8", errors="replace")
            raise RuntimeError(f"R2 {method} failed ({exc.code}): {body}") from exc

    def remote_sha256(self, key: str) -> str:
        status, headers = self.request("HEAD", key)
        if status == 404:
            return ""
        return headers.get("x-amz-meta-sha256", "").lower()

    def upload(self, revision: Revision, digest: str) -> None:
        payload = revision.file_path.read_bytes()
        content_type = mimetypes.guess_type(revision.file_path.name)[0] or "audio/mpeg"
        status, _ = self.request(
            "PUT",
            revision.object_key,
            payload,
            {
                "content-type": content_type,
                "cache-control": "public, max-age=31536000, immutable",
                "x-amz-meta-sha256": digest,
                "x-amz-meta-source": "bandlab-backup",
            },
        )
        if status not in {200, 201}:
            raise RuntimeError(f"unexpected R2 upload status {status}")


def verify_revision(revision: Revision) -> str:
    digest = sha256_file(revision.file_path)
    if revision.expected_sha256 and digest != revision.expected_sha256:
        raise RuntimeError(
            "source SHA-256 does not match its manifest; original file was not uploaded"
        )
    return digest


def upload_one(client: R2Client, revision: Revision, force: bool) -> dict[str, str]:
    digest = verify_revision(revision)
    if not force and client.remote_sha256(revision.object_key) == digest:
        return {"status": "skipped", "sha256": digest}

    last_error: Exception | None = None
    for attempt in range(1, 4):
        try:
            client.upload(revision, digest)
            if client.remote_sha256(revision.object_key) != digest:
                raise RuntimeError("uploaded object hash metadata did not verify")
            return {"status": "uploaded", "sha256": digest}
        except Exception as exc:
            last_error = exc
            if attempt < 3:
                time.sleep(2**attempt)
    raise RuntimeError(str(last_error or "upload failed"))


def catalog_rows(revisions: Iterable[Revision], public_url: str) -> list[dict[str, object]]:
    base = public_url.rstrip("/")
    return [
        {
            "projectId": item.project_id,
            "projectTitle": item.project_title,
            "revisionId": item.revision_id,
            "revisionNumber": item.revision_number,
            "sourceFile": str(item.file_path),
            "size": item.file_path.stat().st_size,
            "objectKey": item.object_key,
            "mediaUrl": f"{base}/{urllib.parse.quote(item.object_key, safe='/')}"
            if base
            else "",
        }
        for item in revisions
    ]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backup", type=Path, default=DEFAULT_BACKUP)
    parser.add_argument(
        "--config", type=Path, default=Path(__file__).with_name(".env.r2")
    )
    parser.add_argument("--workers", type=int, default=3)
    parser.add_argument(
        "--limit", type=int, default=0, help="upload only the first N revisions"
    )
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    backup = args.backup.resolve()
    if not backup.is_dir():
        print(f"backup folder not found: {backup}", file=sys.stderr)
        return 2

    all_revisions, warnings = discover_revisions(backup)
    revisions = all_revisions[: args.limit] if args.limit > 0 else all_revisions
    project_count = len({item.project_id for item in all_revisions})
    total_bytes = sum(item.file_path.stat().st_size for item in all_revisions)
    print(
        f"found {project_count} projects / {len(all_revisions)} revisions / "
        f"{total_bytes / (1024**3):.2f} GiB"
    )
    for warning in warnings:
        print(f"warning: {warning}")

    if not all_revisions:
        print("No importable revisions found. Supply the complete backup with manifest.json files and audio. Existing catalogs were not changed.", file=sys.stderr)
        return 2

    env_file = load_env(args.config)
    public_url = config_value(env_file, "R2_PUBLIC_URL")
    catalog_path = backup / "akrasia_r2_catalog.json"
    atomic_json(
        catalog_path,
        {
            "schemaVersion": 1,
            "toolVersion": TOOL_VERSION,
            "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            "bucket": config_value(env_file, "R2_BUCKET", "akrasia-media"),
            "objects": catalog_rows(all_revisions, public_url),
            "warnings": warnings,
        },
    )
    print(f"wrote migration catalog: {catalog_path}")

    if args.dry_run:
        print("dry run complete; nothing was uploaded")
        return 0

    account_id = config_value(env_file, "CLOUDFLARE_ACCOUNT_ID")
    access_key = config_value(env_file, "R2_ACCESS_KEY_ID")
    secret_key = config_value(env_file, "R2_SECRET_ACCESS_KEY")
    bucket = config_value(env_file, "R2_BUCKET", "akrasia-media")
    missing = [
        name
        for name, value in {
            "CLOUDFLARE_ACCOUNT_ID": account_id,
            "R2_ACCESS_KEY_ID": access_key,
            "R2_SECRET_ACCESS_KEY": secret_key,
        }.items()
        if not value
    ]
    if missing:
        print(
            "missing private configuration: " + ", ".join(missing),
            file=sys.stderr,
        )
        return 2

    client = R2Client(account_id, access_key, secret_key, bucket)
    state_path = backup / "akrasia_r2_migration_state.json"
    state: dict[str, object] = {
        "schemaVersion": 1,
        "toolVersion": TOOL_VERSION,
        "startedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "status": "running",
        "uploaded": 0,
        "skipped": 0,
        "failed": 0,
        "results": {},
    }
    atomic_json(state_path, state)

    def record(item: Revision, result: dict[str, str] | None, error: str = "") -> None:
        results = state["results"]
        assert isinstance(results, dict)
        status = result["status"] if result else "failed"
        state[status] = int(state.get(status, 0)) + 1
        results[item.object_key] = {
            "status": status,
            "sha256": result.get("sha256", "") if result else "",
            "error": error,
            "updatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        }
        atomic_json(state_path, state)
        with PRINT_LOCK:
            print(f"[{status}] {item.project_title} {item.revision_number}")

    with concurrent.futures.ThreadPoolExecutor(
        max_workers=max(1, min(args.workers, 6))
    ) as executor:
        future_map = {
            executor.submit(upload_one, client, item, args.force): item
            for item in revisions
        }
        for future in concurrent.futures.as_completed(future_map):
            item = future_map[future]
            try:
                record(item, future.result())
            except Exception as exc:
                record(item, None, str(exc))

    state["finishedAt"] = dt.datetime.now(dt.timezone.utc).isoformat()
    state["status"] = "complete" if int(state["failed"]) == 0 else "partial"
    atomic_json(state_path, state)
    print(
        f"finished: {state['uploaded']} uploaded, {state['skipped']} skipped, "
        f"{state['failed']} failed"
    )
    return 0 if int(state["failed"]) == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
