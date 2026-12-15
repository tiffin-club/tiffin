/*
 * The talk leaning in by itself: on the first visit, with the curator's question, with a reply that came while it was
 * closed. Owner 12-13: pressing the whole app down 40px and back read as a bug on a phone, so nothing moves the app any
 * more. On a phone what waits is the umbrella's dot alone; docked beside the stage the curtain's pill leans in, as before.
 */
export const leanIn = (panel: number): 'peek' | 'dot' => (panel > 0 ? 'peek' : 'dot');
