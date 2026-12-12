# akrasia / archive · direction study

The creative principles are permanent. These implementation choices are a proposal for review. The reference implementation lives in `direction/` on the isolated direction branch.

## Composition

- Treat the viewport as a continuous black field. Align the wordmark, primary reading edge, transport and filmstrip to the same outer gutter. Let the art cross those guides. Use one high-contrast focal point.
- Use a generous edge on monitors and a reachable lower transport on phones. Anchor metadata to the work. Keep secondary controls in a tray or an inspector. Avoid a dashboard of interchangeable cards.
- Header links lead to the entrance, song index and chapter. Search and an additional menu stay in the same place. Give keyboard users a direct link to content, visible focus and native dialog behavior.
- The artwork, listening page, index, era sequence and editing proof share one set of controls. Studio forms can be denser. Only selected content gets an expanded editor.

## Materials

- CSS variables in `direction/space.css` own the tones, gutters and interaction curve. Ink-black, white, soft secondary gray and low-luminance hairlines. Reserve color for source media. A single white fill identifies the most important play or save action. Draw other controls with text, icons and short underlines. No orange branding.
- Use the repository’s licensed local sans with tighter tracking at large sizes. Set metadata in the system monospace. Keep the wordmark lowercase and text selectable. Preserve original capitalization in editable fields. Use weight, line length and proximity before adding a rule.
- A real source image feeds the environmental painting. Its light and dark structure determines the edges. Texture and irregular pooling come from deterministic noise. Keep the text side quiet and place no essential information in the canvas. The source image remains available separately. Where artwork is missing, use the actual recording envelope.

## Motion

- Interaction motion runs about 140–320 ms. Underlines extend, selections move, and panels slide from the controls that own them. Keep focus on the current action.
- Environmental motion is low amplitude. One canvas carries a record through navigation, with a slight drift while listening. Pause work in a hidden tab. Draw a settled frame on reduced motion.
- Cinematic transitions are for a new work or an exhibition. Let the painting develop before and around the title while controls remain available. Move the subject when opening listening mode. A version swap changes the envelope, time and revision without replaying a page entrance. Changing an inspector leaves the environment intact.
- Native buttons, inputs, focus order and error text are part of the design. Keep sliders accessible to keyboard and touch. Show a human-readable recovery action when a source is unavailable. Use a labelled local draft and explicit discard for preview changes.

## Scope and release

This checkpoint covers the landing, browsing, listening, one historical chapter and representative contextual editing. Production, the full studio and other viewers remain on the previously implemented separate branch. Approval of the direction comes before expansion. See `direction/REVIEW.md` for evidence, limits and the next decision.
