/*
 * The way out of Focus by hand (owner 12-18): a pull from the left edge of the screen to the right. The page follows the finger,
 * grows a little smaller and rounder, and only a long pull lets it go back to the stage; anything shorter springs back to the
 * whole screen, so a hand that plays the page never leaves it by mistake. The rail's Focus button, with the marks up (up.ts), does the same with a tap.
 */

/** How far across the screen the pull must go before it leads out: half of it. */
export const LEAVE_AT = 0.5;

/** Whether a pull let go `dx` px across a screen `width` wide leads out of Focus. Only its length counts, never its speed: a quick
 * flick in a game must not throw the person out of it. */
export function leaves(dx: number, width: number): boolean {
  return width > 0 && dx >= width * LEAVE_AT;
}

/** How the page stands under a pull `dx` px across a screen `width` wide: smaller and rounder as it nears the point it leads out. */
export function pullOf(dx: number, width: number): { scale: number; radius: number; x: number } {
  const p = width > 0 ? Math.min(1, Math.max(0, dx) / (width * LEAVE_AT)) : 0;
  return { scale: 1 - 0.12 * p, radius: 28 * p, x: Math.max(0, dx) * 0.25 };
}
