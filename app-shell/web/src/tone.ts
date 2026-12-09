/**
 * The tone of the app: which dark it is drawn in. The values live in styles.css (`[data-tone]`), so a swatch can wear
 * its own tone. Pure, so it is held by tests; choosing and applying one is the swatches' (Tones.tsx).
 */
export const TONES = ['graphite', 'espresso', 'navy', 'aubergine'] as const;
export type Tone = (typeof TONES)[number];

/** Read by the page before it paints (index.html), so a chosen tone never flashes the other. */
export const TONE_KEY = 'tiffin.tone';

/** Spoken to a screen reader only: a swatch shows its tone, it is not told in words. */
export const TONE_NAMES: Record<Tone, string> = { graphite: 'Graphite', espresso: 'Espresso', navy: 'Ink navy', aubergine: 'Aubergine' };

export const toneOf = (v: string | null | undefined): Tone => ((TONES as readonly string[]).includes(v ?? '') ? (v as Tone) : 'graphite');
