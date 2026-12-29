/*
 * The two stages of a work (owner 2026-12-29): one html that is composed for a phone and composed again for a computer.
 * An agent used to be told a smallest and a largest screen and that a page lays out again on resize, and preview_page
 * showed it the phone alone, so a wide screen was the phone stretched or a column in the middle of it. Said once here,
 * for the directives (/llms.txt, /mcp/skill and the start), kind frame and what preview_page asks beside its wide picture.
 *
 * WIDE is a media query and nothing of the device: a page plays in a frame, so a small card on a computer is PHONE and
 * the same work opened large is WIDE, with what the person did in it kept.
 */
export const WIDE_QUERY = '@media (min-width: 860px) and (orientation: landscape)';

/** Every connected app reads it at the start, where each character is counted: the query itself is in kind frame. */
export const STAGES_DIRECTIVE = 'IF you lay it out -> one html, two stages: PHONE (play on iPhone Safari at 390x844 by touch); WIDE (min-width 860px, landscape): what a tap opens on PHONE already showing beside its part, never PHONE stretched.';

/** find_capabilities, kind frame: the same, whole. */
export const STAGES = {
  one_html: `One html, one set of data and one state, laid out twice: PHONE (390 by 844, touch) and WIDE (${WIDE_QUERY}, from 890 by 626 to 1440 by 900). Never a second page, and never a check of the device or the browser.`,
  wide: 'WIDE opens with what a tap opens on PHONE already showing, each thing beside the part it is about. The subject stays whole and fills the height. Not the phone stretched, and not a column of text far from the subject.',
  pointer: 'On WIDE a pointer and keys add to touch: hover previews what a press keeps, arrow keys step. Nothing works by them alone.',
} as const;

/** What an agent asks itself of the wide picture preview_page gives it. */
export const WIDE_ASKS = 'Does it open with what a tap opens on the phone already showing, each thing beside the part it is about, with the subject whole and filling the height? Where it is the phone stretched, or a column with bare ground around it, lay it out again for this screen.';
