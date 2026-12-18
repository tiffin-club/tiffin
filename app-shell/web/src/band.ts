/*
 * The band at the foot of the screen in Focus (owner 12-18), where Mine's tiffins rail lies when Focus is off. A sweep along it
 * is never the page's: it leads out of Focus at once, and the same finger goes on along the rail that comes back under it, to
 * the tiffin beside. The page is told the band (`--tf-safe-bottom`), so its own controls keep above it.
 */

/** How far the finger must sweep along the band to go to the tiffin beside: one disk and its gap (styles.css `.tiffins .disk`). */
export const BAND_STEP = 52;

/** Where a sweep along the band, let go `dx` px from where it began, goes: the next tiffin (the finger went left), the one before, or none. */
export function bandStep(dx: number): 1 | -1 | 0 {
  return dx <= -BAND_STEP ? 1 : dx >= BAND_STEP ? -1 : 0;
}
