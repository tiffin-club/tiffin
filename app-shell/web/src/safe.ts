/**
 * The safe box a page keeps its controls in: how much of each edge the app's own marks lie over it, in
 * pixels. The page hears it as --tf-safe-top|right|bottom|left (src/play/bridge.client.js): first as ?tfsafe= so
 * its first frame is right, then as {tiffin:'safe'} whenever it changes, since a changed address would load the page again.
 */
export type Safe = { top: number; right: number; bottom: number; left: number };

/**
 * The room the app's own marks take, under the status bar: the header (4 + 44 + 8, stage.ts headerBottom), the rail on the right,
 * the page's name and the tiffins at the foot. Out of focus the stage is drawn inside them (styles.css `.app:not([data-focus]) .pages`),
 * so none lies over the page (owner 12-13: the words ran under the header, the buttons and the rail).
 */
export const HEAD = 56, RAIL = 72, FOOT = 150;

/** From this width the rail keeps its own column; under it (a phone) the page keeps the whole width and the rail floats over its right edge (owner 12-13). */
export const WIDE_FROM = 720;

/**
 * What the app lays over a page: out of focus, nothing but, on a narrow screen, the rail over its right edge, since the stage is drawn in the box they leave. In focus (focus.ts: the
 * page has the whole screen, the header, rail and foot gone) only the device's own edges (`focus`: stage.ts deviceInsets) and, at the
 * top, the one button that leads back, which sits where the header's buttons do.
 */
export function safeOf(top: number, focus: Safe | null = null, narrow = false): Safe {
  return focus ? { top, right: focus.right, bottom: focus.bottom, left: focus.left } : { top: 0, right: narrow ? RAIL : 0, bottom: 0, left: 0 };
}

/** The address's form of the box, and the page's own (bridge) reading of it. */
export function safeQuery(s: Safe): string {
  return [s.top, s.right, s.bottom, s.left].join(',');
}
