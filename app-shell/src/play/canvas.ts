import { CANVAS_CLIENT } from './canvas.gen.js';

/*
 * HTML-in-Canvas where the browser has none of it (owner, 2026-12-21). A page may draw its own DOM into a canvas:
 * <canvas layoutsubtree> / content="drawable", requestPaint and the paint event with changedElements,
 * updateElementGeometry(el, {canvasTransform}), WebGL texElementImage2D / texElementSubImage2D, 2D drawElementImage /
 * drawElement and WebGPU copyElementImageToTexture. Only Chromium has it; on an iPhone every browser is WebKit, which
 * neither draws nor hit-tests a canvas's children, so such a page showed nothing there ("Exploded View" on staging).
 *
 * A page that names the API gets src/play/canvas.client.js first in its head. It does nothing where the browser has
 * any generation of the API; elsewhere it lays the canvas's children in a layer over it, so the pointer finds them
 * where they are drawn, and paints each drawable with a Canvas2D painter of computed styles and layout. The page's
 * own code is untouched. A page that does not name it is served as it was, so its own feature detection stays true.
 */
export { CANVAS_CLIENT };

const NAMES = /\blayoutsubtree\b|\bcontent\s*=\s*["']?drawable\b|\brequestPaint\b|\bupdateElementGeometry\b|\btexElement(?:Sub)?Image2D\b|\bdrawElement(?:Image)?\b|\b(?:copy|draw)ElementImageToTexture\b/i;

/** Whether the page draws its DOM into a canvas. */
export const usesHtmlInCanvas = (html: string): boolean => NAMES.test(html);

const TAG = `<script>${CANVAS_CLIENT}</script>`;

/** The polyfill inside <head> (or right after <html>/doctype), before any script of the page; other pages as they were. */
export function withCanvas(html: string): string {
  if (!usesHtmlInCanvas(html)) return html;
  const at = html.match(/<head\b[^>]*>/i) ?? html.match(/<html\b[^>]*>/i) ?? html.match(/<!doctype[^>]*>/i);
  if (at && at.index !== undefined) { const i = at.index + at[0].length; return html.slice(0, i) + TAG + html.slice(i); }
  return TAG + html;
}
