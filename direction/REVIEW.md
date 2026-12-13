# akrasia / archive — second creative checkpoint

**Approved December 13, 2026.** Angel approved the entrance, navigation, cover color treatment and discovery. The player now reveals undistorted art on playback. Choosing Original or Ink persists by browser. Covers keep their native aspect ratio. The archive app can adopt this direction on the isolated preview branch. This is the same isolated `direction/ink` preview, built from checkpoint `6d2ba35`. The earlier application at `reconstruction/field-notes` and the production entry point are unchanged.

## Try it

Open [Akrasia-Ink.html](../local-proof/Akrasia-Ink.html) on the archive PC with Edge or Chrome. [Open-Ink.cmd](../Open-Ink.cmd) launches the same file. Keep these proofs private. They use the real backup, including paths to unpublished recordings. Drafts and recent listening are local to the browser and origin.

1. Explore the four prints with a pointer, Tab, the left and right keys or a swipe. Choose a title to open the recording. Hover alone is silent. The composition uses UCLA, unlock, how much? and saving. The year, activity marks and totals come from the manifest dates. The four art choices are curated.
2. Choose **may** on the lower edge. Its 236 takes appear grouped by song. Open a version count to hear what was recorded in that month. On phones use the row menu. You can also open the full version history.
3. Use the **akrasia / archive** signature to move between scenes. In **songs → discover**, compare the first and latest takes of “a train let me down” at the same elapsed time. A shorter recording starts from zero if it ends before the chosen moment. The controls remain in place. Open the dock for full listening.
4. Choose **all songs** for the A–Z index. Use **/** and type **unlock v7** to locate that take from any month. Enter opens it paused. Search also understands **version 7** or **#7**. The most recent plays stay on this device and can be cleared.
5. Open the pencil during playback to try a private draft. **Save preview** and **discard draft** affect only this browser. Escape closes panels or minimizes playback. Reduced motion is available from the signature.

## Wordmark and cover interaction

The geometric logo is removed. The signature keeps its prefix as the section name changes. Hover the painting itself or focus a title to reveal its original colors. Playback keeps that song in color even when minimized. Hover never starts or switches a recording. Naturally monochrome covers stay monochrome.

Run `python qa/cover_color.py` for the section names, persistent wordmark, cover colors and silent hover. The test measures actual screenshot pixels for UCLA at desktop and phone sizes. [Updated color comparison](../local-proof/color-review.jpg). The earlier walkthrough below predates these changes.

## Second review

- [x] Replace the top navigation bar and single-song entrance. Preserve the listening visual language, menu access, mini player, waveform, revision chooser, exhibition and local editing.
- [x] Derive a daily activity strip from the 1,139 version dates, group sessions under songs and expose a direct version search. Keep the whole index available. The full song index is grouped by initial on request.
- [x] Give the artwork separate ink layers that respond to the visitor. Keep the anchors stable as the prints move. Respond to playback using the precomputed envelope without creating another audio stream.
- [x] Compare portrait and desktop output. Correct a print intercepting index clicks, a filter control sitting behind the view switcher and a search that stayed confined to the previously selected month.
- [ ] Get Angel’s review of the revised preview before starting the rest of the reconstruction. Continue with the existing inventory. No production release is authorized.

[Desktop](../local-proof/Collection-1440.jpg) · [Phone](../local-proof/Collection-390.jpg) · [Silent walkthrough](../local-proof/Akrasia-Collection.mp4) · [Previous entrance](../local-proof/ink-1440-home.jpg)

Run `python qa/collection.py` to exercise the calendar, focused artwork, version search, first-to-latest playback, letter navigation, all 186 songs, restored scroll and recent listening. The revised `qa/ink.py`, `qa/ink_checks.py` and `qa/ink_motion.py` cover playback, layout, accessibility, editor and interaction capture. The evidence below records the original checkpoint. No live service or personal phone was used in either review.

## First checkpoint at 6d2ba35

## What changed

The [two earlier directions](../local-proof/directions.jpg) exposed complementary problems. The dark archive put too much information and too many actions beside the recording. The more spacious edition made version choice clearer but its orange palette and decorative disc could belong to another artist.

This entrance begins inside a recording. Six selected works lead into the full collection. A relief mask uses the work's identity and sound envelope to spread the cover across the page. The original color image is available under artwork. During playback, the print shifts slowly. Moving from the entrance into listening moves the subject and play control. An inspector or revision change leaves the same artwork in place.

[Design manifesto](../DESIGN_MANIFESTO.md) · [Design system](../DESIGN_SYSTEM.md) · [Development guidance](../AGENTS.md)

## Progress and decisions

- [x] Compare the old and recent versions and preserve the earlier [inventory](../RECONSTRUCTION.md) and [control register](../docs/legacy-controls.md) as the baseline.
- [x] Recompose the entrance, navigation, selection strip, menu, searchable index, filter and sort controls, pagination, empty state and song actions.
- [x] Rebuild full and compact listening, seek waveform, continuous position across versions, queue ordering, repeat, mute, details, timed lyrics, artwork and recording notes.
- [x] Interpret one era with its public dates and description, using the original cover of “a train let me down” and the two songs referenced by the chapter. The available drafts come from the backup. This is a curated exhibit.
- [x] Demonstrate an editor, image validation, save feedback and confirmed discard, all local. The pencil is visible in this private study to facilitate evaluation. It cannot edit the real archive.
- [x] Retain the licensed local font, recording identity, original files and the earlier direct path to version selection. Retire orange UI, the illustrated CD and generic tile layout from this study. No old application bundle loads into it.
- [x] Inspect desktop, portrait, landscape and tablet output. Refine letter spacing, contrast and horizontal layouts. Correct stale edit targets after Next and restore the previous list position when minimizing.
- [x] Obtain approval of the initial visual foundation. Further review requested for discovery, navigation and organic interactions.
- [ ] After approval, adapt the production data interface and authentication, complete the other eras, banner tools, Live, notes, photographs, timeline, Song Worlds and remaining studio, import, settings and error flows. Revisit the full inventory and cross-browser release checks. Keep production promotion separate.

## Evidence

[Desktop views](../local-proof/ink-1440.jpg) · [Phone views](../local-proof/ink-390.jpg) · [Landscape and tablet](../local-proof/sideways.jpg) · [Silent interaction recording](../local-proof/Akrasia-Motion.mp4)

- The local build found 186 backup projects with 1,139 usable MP3 references. 1,078 distinct content hashes supplied the amplitude data. Matching hashes reuse the analysis. Audio is read in place. Only 28 project covers were available, at small resolution. The other works use the recording envelope. Capture labels determine dates, so they are approximate where a year was missing.
- Node syntax checks passed for both browser scripts. Python Playwright used isolated Chromium profiles. At 1440×900 and 390×844 the real transport advanced through the change from v17 to v7 without rebuilding the cover. The screen recording captures the interaction without copying the audio.
- Checks at 320×568, 375×812, 414×896, 768×1024, 1024×768 and 1920×1080 covered reduced motion, single audio, pause, resume, seeking, switching when paused, navigation, filters, empty results, draft validation, timed lyrics, save, discard, queue changes, chapter listening and dock clearance. At 568×320 and 844×390 the entrance and player fit landscape after revision.
- Extra checks over loopback verified byte-range playback, missing file responses, keyboard selection and search, local cover validation and replacement, auto-advance, scrolling back to a selected row and draft restoration. No live writes were used.
- Limits include emulation rather than physical phone testing, no Safari or Firefox pass and no live admin session. The backup cannot stand in for the complete public catalog or prove the status of Supabase imports, the banner schema cache or R2. These remain separate verification steps.

## Reproduction and rollback

Run `python direction/peaks.py` to create the missing waveform cache from the backup if needed. It requires FFmpeg. Run `python direction/build.py` to build the local file. For a temporary loopback preview, run `python direction/serve.py` and open the random address it prints. Stop that process to end the server. It binds only to 127.0.0.1 and serves the preview and listed MP3s.

With the existing project test environment, run `python qa/ink.py`, `python qa/ink_checks.py` and `python qa/ink_motion.py`. Proof files are intentionally excluded from Git. The application and all previous direction files remain on the previous branch. Returning to that branch needs no database rollback.
