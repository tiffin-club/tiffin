/*
 * How a page plays: sandboxed, inside the app, with no way out but the bridge. Ported from Campsite (worker/html.ts).
 *
 * A page is served with a Content-Security-Policy sandbox and no allow-same-origin, so it runs with no origin of its
 * own: it cannot read the app's cookies or storage, open a window or move the top page. It may load scripts, styles
 * and fonts from a few public libraries, the typefaces the app hosts (src/play/fonts.ts) and its page kit (src/play/microkit.ts), and nothing else it can talk to (no http(s) in connect-src; no WebRTC, which no policy holds, so the page's first script takes it away: src/play/store.client.js). A link it shows
 * leaves only through the app (src/play/bridge.ts), which is where tiffin keeps the one way out to a store.
 */

import { privateHost } from '../safety/hosts.js';
import { FONT_DIR } from './fonts.js';
import { KIT_CSS_PATH, KIT_JS_PATH } from './microkit.js';
import { THREE_DIR } from './three.js';

export { privateHost } from '../safety/hosts.js';

/** Where a page may load scripts, styles and fonts from. Agent-made HTML often uses these. */
export const SCRIPT_HOSTS = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'unpkg.com', 'cdn.tailwindcss.com', 'esm.sh'] as const;
const CDNS = SCRIPT_HOSTS.map((h) => 'https://' + h).join(' ');
/** Whether a page may reach this address for a library when it plays: https, on a host its CSP grants. */
export const granted = (u: string): boolean => { try { const x = new URL(u); return x.protocol === 'https:' && (SCRIPT_HOSTS as readonly string[]).includes(x.hostname); } catch { return false; } };

/*
 * The mark on a page a model wrote. The server sets it after the model has answered, so the model cannot leave it
 * off. Such a page was written by something that had read what anyone may have written and holds the person's own
 * data, so it plays with no picture or sound from the web except a clip's thumbnail and the photos the server itself
 * read for it (pictureHosts).
 */
export const MODEL_PAGE = '<meta name="tiffin-page" content="model">';
const MARK = /<meta name="tiffin-page" content="model"(?: data-pictures="([^"]*)")?>/gi;
export const modelPage = (html: string): boolean => /<meta name="tiffin-page" content="model"/i.test(html);

/** The sites whose pictures a model's page may show: those of photos the server read for it. Twelve at most, https, public. */
export function pictureHosts(urls: readonly unknown[]): string[] {
  const hosts = new Set<string>();
  for (const u of urls) {
    try { const x = new URL(String(u)); if (x.protocol === 'https:' && /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(x.hostname) && !privateHost(x.hostname)) hosts.add(x.hostname); } catch { /* not an address */ }
    if (hosts.size >= 12) break;
  }
  return [...hosts];
}
/** The mark as the server writes it, naming those sites. */
export const modelMark = (pictures: readonly string[] = []): string => (pictures.length ? `<meta name="tiffin-page" content="model" data-pictures="${pictureHosts(pictures.map((h) => 'https://' + h)).join(' ')}">` : MODEL_PAGE);
/** A page without any mark: what a model wrote is cleared of its own before the server sets one. */
export const unmarked = (html: string): string => html.replace(MARK, '');
/** The sites the page's mark names. Only the first mark counts: the server's. */
export function picturesOf(html: string): string[] {
  const m = new RegExp(MARK.source, 'i').exec(html);
  return m?.[1] ? pictureHosts(m[1].split(' ').map((h) => 'https://' + h)) : [];
}
/** The page with the server's mark, once, ahead of anything the page itself says. */
export function marked(html: string, pictures: readonly string[] = []): string {
  const bare = unmarked(html), head = bare.match(/<head\b[^>]*>/i);
  return head ? bare.replace(head[0], () => head[0] + modelMark(pictures)) : modelMark(pictures) + bare;
}

/**
 * Headers for a page served to play. `appOrigin`: the only page that may frame it. `model`: the page carries the
 * model mark (true: no pictures from the web but a clip's thumbnail; a list: also those sites), or the page is a
 * bundle (`own`: where its own files are; it shows nothing else, src/page/bundle.ts).
 */
export function playHeaders(appOrigin: string, model: boolean | readonly string[] | { own: string } = false, opts: { fileFrame?: boolean } = {}): Headers {
  const own = typeof model === 'object' && !Array.isArray(model) ? (model as { own: string }).own : null;
  const pictures = Array.isArray(model) ? pictureHosts(model.map((h) => 'https://' + h)).map((h) => ' https://' + h).join('') : '';
  return new Headers({
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'private, max-age=60',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'content-security-policy': [
      'sandbox allow-scripts allow-pointer-lock',
      "default-src 'none'",
      // A bundle's own script chunks and stylesheets (a built web app, 2026-12-19) load from its own files, and no one else's.
      `script-src 'unsafe-inline' 'unsafe-eval' blob: ${CDNS} ${appOrigin}${KIT_JS_PATH} ${appOrigin}${THREE_DIR}${own ? ' ' + own : ''}`,
      `style-src 'unsafe-inline' ${CDNS} https://fonts.googleapis.com ${appOrigin}${FONT_DIR} ${appOrigin}${KIT_CSS_PATH}${own ? ' ' + own : ''}`,
      `font-src data: ${CDNS} https://fonts.gstatic.com ${appOrigin}${FONT_DIR}${own ? ' ' + own : ''}`,
      // A page may unpack its own embedded files and show images or video; it still cannot call any server.
      // A bundle may also fetch its own files (a model loader reads assets/knot.glb), and nothing else.
      `connect-src blob: data:${own ? ' ' + own : ''}`,
      own ? `img-src data: blob: ${own}` : model ? 'img-src data: blob: https://i.ytimg.com' + pictures : 'img-src data: blob: https:',
      own ? `media-src data: blob: ${own}` : model ? 'media-src data: blob:' : 'media-src data: blob: https:',
      'worker-src blob:',
      // A packaged TV (the local .wgt, loaded from file://) frames a page only with a paired TV's own frame key (tvk, src/tv/frame.ts); every other play keeps the app origin alone.
      `frame-ancestors ${appOrigin}${opts.fileFrame ? ' file:' : ''}`,
    ].join('; '),
  });
}
