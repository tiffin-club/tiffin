/*
 * The names a look or an effect goes by, and the kinds of place a design is looked for, as find_capabilities tells them
 * (kind design and motion, owner 2026-12-24: the owner gathered them and asked that whoever uses the connector gets them).
 * Plain names from a fixed list, like the scroll's (src/connector/scroll.ts): no model, no fetch, and none is asked for.
 *
 * The lines are tiffin's own words: the guide the ten effects were gathered from forbids copying it, so nothing of its
 * text or prompts is here. A commercial service is told by its kind and not by name. None of these was played on tiffin.
 */
export interface Look { readonly name: string; readonly does: string }

export const EFFECTS: readonly Look[] = [
  { name: 'particle explosion', does: 'a mark or picture made of thousands of points bursts apart and gathers again' },
  { name: 'gravity drop', does: 'words or pieces fall under their own weight, bounce and come to rest in a heap' },
  { name: 'hyperspace tunnel', does: 'streaks or frames rush past from a centre, as if travelling into the screen' },
  { name: '3D spiral gallery', does: 'pictures stand along a helix that turns as it is scrolled or dragged' },
  { name: 'X-ray cursor', does: 'a small window under the pointer shows what is inside or behind the picture' },
  { name: 'image trail', does: 'pictures are left behind along the path of the pointer and fade in turn' },
  { name: 'liquid cursor reveal', does: 'the pointer wipes through one layer to another with a soft, fluid edge' },
  { name: 'scroll zoom-in', does: 'the view moves into a picture, or through an opening in it, as it is scrolled' },
  { name: 'text scramble', does: 'letters flicker through other characters and settle into the word' },
  { name: 'horizontal scroll', does: 'scenes pass sideways while the reader scrolls on' },
];

export const LOOKS: readonly Look[] = [
  { name: 'liquid motion', does: 'shapes flow, merge and part like fluid' },
  { name: 'holographic', does: 'an iridescent surface whose colours shift with the angle' },
  { name: 'claymorphism', does: 'soft, rounded, puffy shapes that read as modelled clay' },
  { name: 'halftone', does: 'tone made of dots of varying size, as in print' },
  { name: 'isometric', does: 'depth drawn at fixed angles, with no vanishing point' },
  { name: 'kinetic typography', does: 'words move in time with what they say' },
  { name: 'Y2K chrome', does: 'glossy liquid metal lettering of around the year 2000' },
  { name: 'paper cutout', does: 'flat layers of paper with small shadows between them' },
  { name: 'infinite zoom', does: 'each scene holds the next, so the zoom does not end' },
  { name: 'vaporwave', does: 'pink and cyan, grids, sunsets and early computer graphics' },
  { name: 'Bauhaus', does: 'circles, squares and triangles in primary colours on a strict grid' },
  { name: 'neubrutalism', does: 'flat bright blocks, thick black outlines and hard shadows' },
  { name: 'shape morph', does: 'one outline turns into another without a cut' },
  { name: 'Memphis design', does: 'squiggles, dots and clashing colours of the 1980s' },
  { name: 'line animation', does: 'a drawing draws itself, stroke by stroke' },
  { name: 'low poly', does: '3D built of a few flat facets that show' },
  { name: 'squash and stretch', does: 'a thing flattens as it lands and lengthens as it flies, so it has weight' },
  { name: 'grainy gradient', does: 'a soft gradient with film-like noise over it' },
  { name: 'glitch', does: 'slices, colour channels and blocks jump as a broken signal does' },
];

/** Kinds of place a design is looked for before it is made. */
export const REFERENCES: readonly string[] = [
  'galleries of experimental and interactive websites',
  'collections of hero sections alone (the first screen of a site)',
  'galleries of Korean web design, for a page read in Korea',
  'libraries of real products\' screens and user flows, some of which answer an agent over MCP, often on a paid plan',
  'award galleries of websites, and mood boards',
];

export const DESIGN = {
  how: 'Names for looks and effects: a person who says one means a particular thing, and a name says which. They are names to choose from, and any other, or none, is as welcome. Skills an agent can add for motion are in open_tools (kind motion).',
  effects: EFFECTS,
  looks: LOOKS,
  look_first: { how: 'Kinds of place to look before a design is made; your own web search finds them.', kinds: REFERENCES },
  on_tiffin: {
    pointer: 'A phone has no pointer: a finger takes its place, on what has touch-action: none. While people browse, the way the app turns is the app\'s, and only a drag across it stays with the page.',
    reduced_motion: 'For a person who asks their phone for less motion (prefers-reduced-motion), the same words and pictures stand in place.',
  },
} as const;
/** The same in a line, where the whole answer was asked for. */
export const DESIGN_LINE = `Effects a person may ask for by name: ${EFFECTS.map((e) => e.name).join(', ')}. Ask with about opening "design:" (or kind design) for what each does, names of looks and where to look first.`;
