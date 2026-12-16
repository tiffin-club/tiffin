/*
 * The safe box: a page runs under the whole screen and the app's header, rail and foot float over it (spec 12-16 ④), and it says what lies
 * over each edge (in focus: the device's own and the button back) in four CSS variables (web/src/safe.ts, the page's bridge sets them). One text, carried by every call that makes a page (the
 * in-app maker's playbook, the keeper's maker, Hermes's guide), so no call keeps its own, older numbers. The fallbacks
 * are 0: out of focus, and outside the app, nothing lies over the page. A constant of this repository.
 */
export const SAFE = 'A page runs under the whole screen: the app\'s header, the page\'s name and the line of tiffins at the foot float over it, and step back once the page is touched. On a phone its rail of buttons floats over the page\'s right edge (on a wider screen it has a column of its own); when the page has the whole screen (focus) the device\'s own edges and the one button back lie over it. The app says how much in four CSS variables, in pixels: write var(--tf-safe-top, 0px), var(--tf-safe-right, 0px), var(--tf-safe-bottom, 0px) and var(--tf-safe-left, 0px). Every control the person touches (a button, a slider, steering, a score or other HUD) sits inside that box; only backgrounds, canvases and pictures run to every edge.';

/** The page played with the hands says so, so the app can offer it the whole screen (web/src/safe.ts, the bridge's 'play'). */
export const PLAY = 'A page the person plays or steers with their hands (a game, a simulator, a 3D scene) says so with <meta name="tiffin-mode" content="play"> in its head: the app then offers it the whole screen, with its header, rail and swipes gone and the same four variables telling it the device\'s own edges. Every other page leaves the meta out.';

/*
 * The top row (2026-12-16, Block Down on 390 by 844: a "13% destroyed" readout set on its own at the top right lay
 * over the title once the rail took its room, and the page ran 21 pixels off the left). A readout and the title share
 * one row; the look measures what still collides (TEXT_OVERLAP, OCCLUDED, OFF_SCREEN in src/make/geometry.ts).
 */
export const ROW = 'The top of a face is one row: the title and any readout (a score, a percentage, a timer, a HUD) sit side by side in one flex row with a gap, the title\'s box with min-width: 0 so it wraps or shrinks, a readout with flex: none. The row starts below var(--tf-safe-top, 0px) and ends before var(--tf-safe-right, 0px); a readout is never positioned on its own (fixed or absolute) where the title is. Nothing is wider than the screen: every flex or grid child that holds words has min-width: 0, and nothing is placed past the left or right edge; tiffin hides sideways overflow on html and body.';

/** What every page is served with, ahead of its own styles: it never scrolls sideways (a page is one screen). */
export const FLOOR_CSS = 'html,body{overflow-x:hidden!important;max-width:100%!important}';

/** The page with the floor's style first in its head (one line: the page's lines keep their numbers). */
export function withFloor(html: string): string {
  const tag = `<style id="tiffin-floor">${FLOOR_CSS}</style>`, head = html.match(/<head[^>]*>/i);
  return head?.index !== undefined ? html.slice(0, head.index + head[0].length) + tag + html.slice(head.index + head[0].length) : tag + html;
}
