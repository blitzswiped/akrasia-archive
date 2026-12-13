# akrasia / archive • field notes
Base 0146338 (akrasia-archive-update), plus 93b2614 (deployed PC differences). Branch reconstruction/field-notes. No production release, content migration or DB changes authorized by this preview.

## Approved Ink continuation · December 13
- [x] Owner approved the watercolor entrance, dynamic wordmark, discovery and navigation. Keep production separate.
- [x] Transition to intact covers on playback, add a persistent Original / Ink choice and verify the original image on the real UCLA recording.
- [x] Connect the new entrance, exploration, player and studio to the paginated read-only preview on direction/ink. Live visitor view showed 190 song groups and 1,139 recordings.
- [x] Run desktop and phone scenarios with isolated records for studio access, editing, uploads, import, old schemas and session clearing.
- [x] Resolve collapsed gallery images, empty banners, video detachment, inaccessible draft controls, missing artwork after an edit and visual overlap on Live. Repeat the desktop and phone tests. See [Ink QA](INK-QA.md).
- [ ] Verify real authenticated preview, hosted release settings and service capabilities.

## Earlier checkpoint
- [x] Read both Git trees, compare the local release, catalog original surfaces, capture the old listener and administrator with fabricated records and networking blocked. This is a role simulation, not a live admin session.
- [x] Check SQL, provenance and media paths, auth, player lifetime and failure states.
- [x] Replace shell, viewer selection and listening transport.
- [x] Build exhibitions, session timeline, live and workspace with contextual editing.
- [x] Validate preview behavior with fake writes, inspect desktop and phone, compare before and after.
- [x] Serve an isolated loopback preview. Real public browser shows 190 song groups and 1,139 audio rows. Verified playback, pause and the first exhibition.
- [ ] Verify a hosted preview, a real signed-in session and production service contracts. Vercel CLI failed in this session. See QA.md before release.

## Interface ledger and decisions
The generated control register in docs/legacy-controls.md indexes the original templates, action handlers and dialogs. The old source remains as a regression reference only. No old app shell, script or stylesheet should ship with the new release.

|Previous surface|Disposition and destination|
|---|---|
|Film gate, scramble finale, cinema masks, intro handoff|Remove blocking introductions. Replace with a group of interactive prints and a recording calendar. Keep original films as source assets.|
|Folder tree home, counters, smart views and results|Rebuild as a listening archive with a searchable song index, first and latest takes, filters and monthly sessions. Paths become workspace organization.|
|Song Worlds hub, tabs, overview, versions, notes, artifacts, credits, comparison|One deep link per recording. Keep context alongside the version list. Replace two simultaneous comparison players with switching revisions at the same time.|
|Player strip, full screen, queue, lyric focus, inspector, cover palette, inline quick edits|One permanent media element outside navigation. Separate listening, lyrics and queue. One contextual editor. Remove word animation and competing playback.|
|Image rows, gallery arrows, video, text modal, notes attached to songs and folders|Independent gallery, film viewer and reader. Open related recording deliberately. Audio persists through reading and photographs.|
|Eras shelf, full view, suggestions, era/folder assignment, inline and modal editing|Exhibition with chapters, dated context, related work, one editor and one membership workflow. Retire guessed mass assignments.|
|Calendar, timeline filters, sort/zoom and day drawer|Chronological session journal with anchors, recording progress and jumps. No decorative chart.|
|Live lobby, stage, follower, countdown, private rehearsal, set queue, chat, audience tools, announcements, premiere calendar|Performance index and room, listening by consent, rehearsal separated from broadcast, show editor and moderation. Private media must not appear in public set data.|
|History, listening counts, changelog, settings, access links, sign-in and password flows|Local listening history and preferences, archive changes and plays, server-checked studio. Retire client-side temporary access shortcuts.|
|Control panel, organize overlay, inspector, explorer, contextual actions, create dialogs, multi-select, sort, move, batch edits, folder rules|One studio with selection and deliberate commands. Consolidate rules into reviewable batch actions. No automatic writes on load.|
|File intake, metadata, placement, artwork, role, recording link, credits, streaming links, lyrics, banners|Typed forms and preview before save. Upload only after validation.|
|BandLab folder, scan, selection, cover matching, analysis, progress, cancellation, undo|Manifest review with identity checks, counts and per-file outcomes. Keep verified R2 links. Replace broad time-window deletion with deliberate selection.|
|AI review, lyrics timing, evidence, tags/aliases, measurements, era candidates|Private review with audition, correction and approval. Preserve provenance. No automatic publication.|
|Toasts, confirmation, mobile exit button, tab overlay, onboarding, error and empty states|Native focus-managed dialogs and normal routes, actionable recovery, clear back path, safe-area transport.|
|Guidelines and playground|Keep development references out of the deployed exhibition.|

## Evidence and design direction
- Old archive.js loads one page, binds data to rendered table rows and normalizes versions during initial load. The 1,000-row cutoff is consistent with the earlier admin view. A rendered row should never be a prerequisite for discovery or deduplication.
- Player, comparison, live and review can own separate media elements. The viewer must dispatch on type before any queue mutation.
- Blank admin configuration previously enabled local admin. Verify authenticated status using is_akrasia_admin() and existing RLS. Leave the private provenance table private.
- setup SQL omits banner fields, the independent banner migration adds them, and public storage select covers era covers only. Do not send unsupported fields or lose unrelated edits. Private era membership alone does not restrict an otherwise public asset.
- The PC release includes R2 verification, recording links and an optional intro missing from the upstream branch. Preserve them at the data boundary. The preview needs no duplicate storage.
- Direction: a physical listening copy. Warm paper, black ink, vermilion registration marks, reflective disc, handwritten artist mark. An index for finding things, a sleeve for listening, marginal dates for history. Studio is a working proof with visible staging status.
