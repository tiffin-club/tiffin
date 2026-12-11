/**
 * The safe box a page keeps its controls in (owner 12-11): how much of each edge the app's own marks lie over it, in
 * pixels. The page hears it as --tf-safe-top|right|bottom|left (src/play/bridge.client.js): first as ?tfsafe= so
 * its first frame is right, then as {tiffin:'safe'} whenever it changes, since a changed address would load the page again.
 */
export type Safe = { top: number; right: number; bottom: number; left: number };

/** The rail over the right edge, and the page's name and the tiffins over the foot: the room kept clear of a page's controls. */
export const RAIL = 72, FOOT = 150;

/**
 * What the app lays over a page: its header down to `top` (stage.ts headerBottom), the rail, the foot. In focus (focus.ts: the
 * page has the whole screen, the header, rail and foot gone) only the device's own edges (`focus`: stage.ts deviceInsets) and, at the
 * top, the one button that leads back, which sits where the header's buttons do.
 */
export function safeOf(top: number, focus: Safe | null = null): Safe {
  return focus ? { top, right: focus.right, bottom: focus.bottom, left: focus.left } : { top, right: RAIL, bottom: FOOT, left: 0 };
}

/** The address's form of the box, and the page's own (bridge) reading of it. */
export function safeQuery(s: Safe): string {
  return [s.top, s.right, s.bottom, s.left].join(',');
}
