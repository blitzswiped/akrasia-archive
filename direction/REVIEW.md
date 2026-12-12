# akrasia / archive — creative direction checkpoint

**Awaiting Angel's approval.** This study lives on `direction/ink`. It leaves the previous build at `reconstruction/field-notes` (`cb021c1`) and its production entry point untouched. No hosted release, schema change, upload or production write has been made for this study.

## Try the study

On the archive PC, double-click [Open-Ink.cmd](../Open-Ink.cmd) or open [Akrasia-Ink.html](../local-proof/Akrasia-Ink.html) directly in Edge or Chrome. The file uses the original local recording paths. Keep the HTML and proof files private. A local web session and a directly opened file have separate browser drafts.

1. Start **unlock**. Seek into the recording. Open **v17 of 17** and choose **v7**. Compare that phrase at the same playback time. A shorter take starts from the beginning if the chosen moment falls outside it.
2. Minimize. Select another cover to look around while the first song continues. Use the dock to return to what you hear. The arrow keys or a horizontal swipe change the featured work.
3. Open **songs**, search with **/** and use the filters. Choose a title to inspect it or press its play button to listen. Try the version picker or queue from the recording.
4. Open **eras**. Hear the earliest take in **before akrasia**, then scroll to explore the two recordings in context.
5. In the player, use the pencil to change a title, credits, notes, cover or lyrics. **Save preview** stores the draft locally. Reopen the pencil and choose **discard draft** to restore the original. Lyrics accept plain text and optional `[mm:ss]` lines.
6. Use the top-right menu to reduce motion. Device-level reduced motion takes priority. Escape closes the current inspector or minimizes playback. Space toggles playback outside other controls.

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
- [ ] Obtain creative approval before the rest of the rollout.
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
