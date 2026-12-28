/*
 * No rule keeps a page's words or controls out of a box any more (owner 12-19, docs/INTERACTION_SPEC.md §1): out of Focus the
 * app draws the page as a card below its header and the page is looked at, not played; in Focus it has the whole screen.
 * The app still tells the page what lies over it (--tf-safe-*, web/src/safe.ts) for pages made before; no call that makes a
 * page asks for it, and every one says the whole width is the page's (WHOLE, src/make/lean.ts). A constant of this repository.
 */

/** The page played with the hands says so, and has the whole screen: the app's one mark over it then keeps off its controls (web/src/safe.ts sideUp, the bridge's 'play'). */
export const PLAY = 'A page the person plays or steers with their hands (a game, a simulator, a 3D scene) says so with <meta name="tiffin-mode" content="play"> in its head. The whole screen is then the page\'s, its foot and its sides too: a stick, pads and buttons stand where the thumbs are. While a work is only watched, the app\'s buttons stand over its four corners, with its name above those at the foot, and on a phone they soon grow small. In their hands one small round mark of the app\'s stays, the way out: at the foot near the left edge, or higher up that edge where the page has a control there. What a finger works is an element of its own that listens for it, not only painted on a canvas: the app sees where such an element stands and keeps the mark off it. Every other page leaves the meta out, and has the same over it.';

/*
 * The top row (2026-12-16, Block Down on 390 by 844: a "13% destroyed" readout set on its own at the top right lay
 * over the title, and the page ran 21 pixels off the left). A readout and the title share one row; the look measures
 * what still collides (TEXT_OVERLAP, OFF_SCREEN in src/make/geometry.ts).
 */
export const ROW = 'The top of a face is one row: the title and any readout (a score, a percentage, a timer, a HUD) sit side by side in one flex row with a gap, the title\'s box with min-width: 0 so it wraps or shrinks, a readout with flex: none. A readout is never positioned on its own (fixed or absolute) where the title is. Nothing is wider than the screen: every flex or grid child that holds words has min-width: 0, and nothing is placed past the left or right edge; tiffin hides sideways overflow on html and body.';

/** What every page is served with, ahead of its own styles: it never scrolls sideways (a page is one screen). */
export const FLOOR_CSS = 'html,body{overflow-x:hidden!important;max-width:100%!important}';

/** The page with the floor's style first in its head (one line: the page's lines keep their numbers). */
export function withFloor(html: string): string {
  const tag = `<style id="tiffin-floor">${FLOOR_CSS}</style>`, head = html.match(/<head[^>]*>/i);
  return head?.index !== undefined ? html.slice(0, head.index + head[0].length) + tag + html.slice(head.index + head[0].length) : tag + html;
}
