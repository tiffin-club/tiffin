/*
 * The movements a change in data can drive, by the names they go by, as find_capabilities tells them (kind motion,
 * owner 2026-12-23: an agent asked for a market's shares to play by the quarter looked for tiffin's word on motion and
 * found scroll movements alone). Names and facts from a fixed list, like the scroll's (src/connector/scroll.ts).
 *
 * All seven were played on 12-23 in one page, five quarters of two markets, under the clock the bridge gives a page
 * (src/play/bridge.ts), at every size the check plays (src/connector/frame.ts), in Chromium. Not on an iPhone.
 */
export interface ChangeMove { readonly name: string; readonly does: string; readonly on_tiffin?: string }

export const CHANGE_MOVES: readonly ChangeMove[] = [
  { name: 'area morph', does: 'a shape grows and shrinks with its value, so a share is seen gaining before its figure is read' },
  { name: 'object constancy', does: 'the same company, place or person stays one element that travels from its old size to its new one, its mark and colour with it, where a redraw makes a reader find it again' },
  { name: 'one scale for two totals', does: 'two wholes are drawn at one amount to the pixel, so 74% of a small market reads smaller than 38% of a large one' },
  { name: 'timeline play', does: 'the periods play by themselves, a rest on each, and stop at the last', on_tiffin: 'the page\'s clock: tiffinTime tells the second, and tiffinhold, tiffinresume and tiffinseek are heard (kind frame, in_the_page.clock)' },
  { name: 'time scrub', does: 'a finger on the shape itself carries time forward and back, and it settles on the nearest period', on_tiffin: 'opened whole (Focus, and from its link) the page has every drag on what has touch-action: none. While people browse, the way the app turns is the app\'s, and only a drag across it stays with the page, so a tap or a key reaches each period too' },
  { name: 'focus and dim', does: 'a tap keeps one thing at full strength, fades the rest and shows its own history' },
  { name: 'annotated turning point', does: 'the headline changes at the period where the story turns, so the words and the shape say the same thing' },
];

export const CHANGE = {
  how: 'Movements a change in data can drive, by name: a person who asks for a chart that moves, or for a year that plays, often means one of these. They are names to choose from, and any other movement, or none, is as welcome.',
  moves: CHANGE_MOVES,
  on_tiffin: {
    between: 'A figure shown between two periods is one nobody measured: a shape can pass through it while the printed figure goes from one period\'s to the next.',
    data: 'The periods go in publish_page\'s data, apart from the html, so the next one arrives with set_page_data under the same link.',
    size: 'Shapes that fill the screen are measured from the viewport and laid out again on resize; a mark too small to read at 390 by 844 can give way to a name.',
    reduced_motion: 'For a person who asks their phone for less motion (prefers-reduced-motion), the last period stands in place and a tap goes to another.',
  },
} as const;
/** The same in a line, where the whole answer was asked for. */
export const CHANGE_LINE = `Movements a change in data can drive, by name: ${CHANGE_MOVES.map((m) => m.name).join(', ')}. Any other, or none, is as welcome. Ask again with kind motion for what each does and what it needs on tiffin.`;
