# akrasia / archive · direction study

The monochrome, cinematic foundation is approved. This second study tests navigation, discovery, the entrance composition and responses to input. The reference implementation lives in `direction/` on the isolated direction branch.

## Composition

- Treat the viewport as a continuous black field. Align the wordmark, primary reading edge, transport and calendar to the same outer gutter. Let the art cross those guides. Use one high-contrast focal point.
- Use a generous edge on monitors and a reachable lower transport on phones. Anchor metadata to the work. Keep secondary controls in a tray or an inspector. Avoid a dashboard of interchangeable cards.
- The text-only wordmark opens the archive menu from every scene. The prefix and slash stay fixed. Only the section name changes, using the original seven-step letter reveal. The entrance reads “akrasia / archive”, Songs reads “akrasia / songs”, Eras reads “akrasia / eras” and the player reads “akrasia / music”. Reduced motion and screen readers get the destination immediately. Keep destinations visible beneath it at the entrance. In the other scenes a single search control sits alongside the signature. Keep the remainder of the upper edge available to the artwork. Provide a skip link, visible focus and native dialog behavior.
- The entrance looks at the whole collection. Compose overlapping impressions of different sources and mark each with an operable song name. On portrait screens recompose the scene vertically. The activity strip counts revisions each day. Its month buttons open exactly those recordings. No transport appears until a recording has been selected.
- Start Songs with a first and latest comparison, briefly show recent listening when available and limit the recent recordings section to five songs. Put the complete alphabetical index and session calendar one action away. Search works across the full archive and recognizes a take number. Inside a month, date and version counts describe that month. Keep a route back to the complete set of versions.
- The artwork, listening page, index, era sequence and editing proof share one set of controls. Studio forms can be denser. Only selected content gets an expanded editor.

## Materials

- CSS variables in `direction/space.css` own the tones, gutters and interaction curve. Ink-black, white, soft secondary gray and low-luminance hairlines. Reserve color for source media. A single white fill identifies the most important play or save action. Draw other controls with text, icons and short underlines. No orange branding.
- Use the repository’s licensed local sans with tighter tracking at large sizes. Set metadata in the system monospace. Keep the wordmark lowercase and text selectable. Preserve original capitalization in editable fields. Use weight, line length and proximity before adding a rule.
- A real source image feeds the environmental painting. Its light and dark structure determines the edges. Texture and irregular pooling come from deterministic noise. Keep the text side quiet and place no essential information in the canvas. Keep source color underneath the ink. Restore it when the pointer crosses the print, a control receives focus or the recording plays. Keep monochrome originals and waveforms neutral. Hover is silent. The source image remains available separately. Where artwork is missing, use the actual recording envelope.

## Motion

- Interaction motion runs about 140–320 ms. Underlines extend, selections move, and panels slide from the controls that own them. Keep focus on the current action.
- Environmental motion is low amplitude. The entrance uses a dry print and a lighter edge for each source. Tiny offsets give them depth, while the controls stay still. A focused or touched title lifts its own print. When browsing, a faint impression in the margin comes from the selected cover or waveform. Hover never starts audio.
- One canvas carries the listening print. A small scale change tracks the actual amplitude envelope during playback. A new take changes the light and sound without rebuilding the print. The artwork and controls shift to make room for an editor. Settle the reveal when hidden. Respect reduced motion on the device and offer stillness in the menu.
- Cinematic transitions are for a new work or an exhibition. Let the painting develop before and around the title while controls remain available. Move the subject when opening listening mode. A version swap changes the envelope, time and revision without replaying a page entrance. Changing an inspector leaves the environment intact.
- Native buttons, inputs, focus order and error text are part of the design. Keep sliders accessible to keyboard and touch. Show a human-readable recovery action when a source is unavailable. Use a labelled local draft and explicit discard for preview changes.

## Scope and release

This checkpoint covers the landing, browsing, listening, one historical chapter and representative contextual editing. Production, the full studio and other viewers remain on the previously implemented separate branch. Review the revised entrance, navigation and discovery experience before expanding to the remaining interfaces. See `direction/REVIEW.md` for evidence, limits and the next decision.
