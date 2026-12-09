import { BRIDGE_CLIENT } from './bridge.gen.js';

/*
 * A small script (src/play/bridge.client.js) added to every page when it is served. A page plays sandboxed with no
 * origin (src/play/serve.ts), so it cannot leave its frame or speak to the app except through this. It only reports;
 * the app decides. Ported from Campsite's bridge, which carried the same messages under the name "campsite".
 *
 * What it reports, as {tiffin: kind, ...}:
 *   'open', url        an https link in the page was tapped. A sandboxed page cannot leave its frame, so this is the
 *                      one way out: the app decides where it goes (the commerce exit goes through tiffin's own
 *                      redirect, which keeps the purchase fee's attribution).
 *   'drag', dx | dy / 'release', dx | dy, v
 *                      a clearly sideways (dx: the page turn) or vertical (dy: the next tiffin) drag that scrolled
 *                      nothing, on an element the page does not claim (preventDefault, touch-action none / pan-x),
 *                      and its end (v in px/ms). A brush stroke or a dial is never a page turn.
 *   'touch'            the person touched the page; 'mouse' a mouse moved over it (at most twice a second).
 *   'tap'              a tap on a part of the page that does nothing with it (no link, button, field, media, tap
 *                      listener or pointer cursor there): the app's to use.
 *   'knock'            a still tap on a 3D page (window.tiffinKit) not yet entered.
 *   'key', key / 'wheel', dy / 'escape'
 *                      keys, wheel and Esc the page did not use.
 *   'time', t, d       where the page is in its own timeline, in seconds: a playing <video>/<audio>, a finite
 *                      animation, or what the page says with window.tiffinTime(t, d).
 *   'hold', on         the person's hand is on a page that keeps time, or has been still for 3.5 s.
 *   'offers'           the page links to https pages: the app may answer {tiffin:'offersof', out, checkout, carts},
 *                      and the bridge takes rows of stores that will not sell out of the page and points the rest at
 *                      their checkout; the page hears 'tiffinoffers'.
 *   'words', lang, words   the words the page shows, [[id, text], ...] in order: a browser's translation reaches the app's
 *                      page and never one playing sandboxed, so the app holds these as text for the browser to
 *                      translate (web/src/words.ts) and answers {tiffin:'said', words:[[id, was, now], ...]}; the
 *                      bridge puts `now` in the text `was` came from, if the page has not changed it since. What is
 *                      hidden, marked translate="no" / .notranslate, code, or rewritten again and again is not told.
 * The story's life is the same in every page: a touch holds it ('tiffinhold'); 3.5 s after the hand leaves it goes on
 * ('tiffinresume' {t}); a page that does not go on is sent to its end ('tiffinseek' past its duration), so its front
 * turns to its back (.face.back). A page someone has entered (window.tiffinInside) is left alone.
 * The app may send {tiffin:'flip'}, {tiffin:'seek', t} and {tiffin:'pause', on}.
 */
const BRIDGE = `<script>${BRIDGE_CLIENT}</script>`;

/** Puts the bridge inside <head> (or right after <html>/doctype), never before the doctype, so standards mode holds. */
export function withBridge(html: string): string {
  const head = html.match(/<head[^>]*>/i);
  if (head && head.index !== undefined) { const at = head.index + head[0].length; return html.slice(0, at) + BRIDGE + html.slice(at); }
  const root = html.match(/<html[^>]*>/i) ?? html.match(/<!doctype[^>]*>/i);
  if (root && root.index !== undefined) { const at = root.index + root[0].length; return html.slice(0, at) + BRIDGE + html.slice(at); }
  return BRIDGE + html;
}
