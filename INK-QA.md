# akrasia / archive · Ink preview

December 13, 2026 · direction/ink · local review only

[Connected archive](http://127.0.0.1:4191/) · [Sample studio](http://127.0.0.1:4192/?staff#studio) · [Visual review](local-proof/Ink-Review.html)

## What changed

- The entrance combines artwork, titles and a calendar of sessions. Color follows the pointer, keyboard focus and playback. The lowercase wordmark follows the section. No emblem or blocking introduction.
- Now Playing keeps one media element. Starting a track reveals the uncropped original after the browser reports playback. A manual Original or Ink choice persists locally. Pausing, opening a note and comparing versions retain playback state. With no artwork there is no misleading switch. An audio envelope is used when available. Tracks without analysis use a time scale.
- Songs has discovery, first and latest take comparison, monthly sessions, alphabet selection, exact version search, filters and recent listening. Cross-content matches link to their own readers or viewers. Recording pages group context, credits and changes across versions.
- Eras uses confirmed relationships. An existing banner keeps its positioning and style. Chapters without one can draw on a linked recording. An exhibition can compare first and last in-era takes. Live presents a performance, scheduled shows, rehearsal, set lists and historical recordings. Timeline groups dates and marks first takes, later versions and chapter changes.
- Photos use an independent contact sheet and viewer. Notes use a reader with related entries. Neither acquires an audio slot. Video uses a permanent media node and a measured screen position so it can stay connected across navigation.
- The studio includes contextual editors, draft previews, bulk placement and ordering, metadata, lyrics, tag aliases, reviews, artwork, eras, performance sets and manifest import. Preview changes stay in the current browser. The sample archive uses synthetic content, isolated fixture authentication and a network policy limited to its own origin.

## What stayed and why

[The original control inventory](docs/legacy-controls.md) and [surface decisions](RECONSTRUCTION.md) describe the earlier application. The production scripts and the cream-colored listening edition's home, header, deck and full player are excluded from Ink's entry points. The private backup editor and its study chapter live in direction/proof.js, excluded from the connected build. The prior branch remains available for comparison.

The reconstruction retains the existing Supabase client, verified user and administrator checks, storage resolver, R2 URLs, version relationships, archived metadata and live room protocol for compatibility. It reuses the earlier reconstruction's typed editors, importer, capability detection, native dialogs and dedicated reading layouts. These preserve validation, role checks and content-specific behaviors. The studio is still a drawer-based editing workspace. The original table-based importer and old Song World tab stack are absent. There were no SQL, storage or access policy changes.

## Evidence

- Real visitor session in the in-app browser at 1280 × 720 showed 190 song groups and 1,139 recordings. UCLA v18 played, switched to Original and paused at four seconds. This verifies one recording, not all URLs or the status of past imports. The private backup has 186 projects and 1,139 version references. Its 28 small covers can look soft. The grouping difference is unresolved.
- The isolated build passed qa/artwork.py on six sizes including 320 × 568 and 568 × 320. It checked actual media time, image fit, persistence and pause. qa/cover_color.py sampled pixels and checked silent hover, focus, playback, minimized art and wordmark changes. qa/collection.py checked calendar navigation, comparison time, v7, all 186 songs and recent listening. qa/ink_checks.py passed eight phone, landscape, tablet and desktop sizes up to 1920 × 1080, including reduced motion.
- qa/connected.py ran at 1366 × 864 and 390 × 844 using a fake backend and local media. It tested continuity, timed lyrics, updating artwork during playback, image sizing, note creation, editing, preview, reloading, bulk changes, eras and banner position, live rehearsal, review, image and audio upload, manifest duplication and rescan, removal of a disposable item and sign-out. A video record used test audio for transport continuity. It did not test a production video codec. Other checks included denial, admin query handling, offline and empty states, over 1,000 records and missing banner columns. No backend writes were observed.
- Source version labels are preserved independently of selection keys. The live UCLA list contains two entries labeled v1 with the same displayed date. The player shows v18 and 19 takes. Both v1 rows remain selectable. Whether the files match is unverified. qa/versions.py checked a duplicate v1 and an unnumbered entry at widths 390 and 1280. Both remained individually selectable. The search returned no invented v3.
- qa/preview_routes.py checked a playing sample recording through 15 routes at widths 320, 390, 768 and 1280. Rendered captures prompted fixes to gallery layout, chapter art, the live feature and video placement. qa/ink_report.py builds the 26-view comparison from the captures.
- Both Node builds and all six scripts/test-*.mjs contract suites passed. The project is plain JavaScript. Node syntax checks supplement the browser tests. No standalone type checker or linter is configured.
- The headless browser could not load the external SDK. Its tests used intercepted requests. The real catalog check used the in-app browser. No real administrator credentials, production writes, cross-browser pass or physical phone verification. The Vercel CLI account check failed. No hosted Ink deployment, remote push or promotion.

## Reproduction and release

Run `node scripts/build-edition.mjs --ink` then `python scripts/run-ink.py --open`, or reopen the existing builds using Open-Archive.cmd. The Ink build always emits RELEASE = false. Use the connected service for public reads. The sample's staff flag works only on port 4192. Do not upload that directory, the private backup, local-proof or fixture files.

For a hosted review, use only the static output in .preview-build/ink on a separate Vercel preview target. The current default Vercel configuration builds the previous edition. Do not promote it as Ink. Verify sign-in redirects, server-side denial for an ordinary user, actual administrator privileges, signed media access, banner column availability, R2 playback and disposable edits against a separate testing project first. Test Safari, Firefox, physical phones and real video. Reconcile the inventory by source revision ID before making claims about every import. The manifest importer links verified R2 objects and skips unverified matches. No speculative re-upload occurs.

A release with writes requires an explicitly reviewed release configuration and separate approval. Compare the validated preview and release outputs, verify the correct Supabase project and keep the previous deployment ready for rollback. Until those gates pass, keep the existing production deployment. Stop the loopback servers to close the preview. There is no data migration to reverse.
