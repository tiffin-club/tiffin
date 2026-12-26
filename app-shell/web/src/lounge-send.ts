import type { Kept } from './asking.js';

/*
 * A work sent to the Lounge by its maker's one press (CONTEXT.md Lounge): it goes as they see it, and nothing is asked. That it is there,
 * or on its way, is the mark's to show, on the rail and in the ⋯; a message says only that it could not go. DOM-free.
 */

/** The change they are looking at and have not kept yet: to send it is their yes to it. Turned to the page as it was, that is what goes. */
export const goesWith = (unkept: Kept | null, /** The change they turned back from. */ earlier: string | null): Kept | null => (unkept && earlier !== unkept.change ? unkept : null);

/** What is told of it: that it did not go, and why. */
export const sentSays = (r: { lounge: string; says?: string[] }, title: string): { title: string; line: string } | null => (r.lounge === 'no' ? { title: 'It did not go up', line: r.says?.[0] ?? title } : null);
