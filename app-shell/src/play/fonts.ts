/*
 * The fonts a played page may name and always get (QA 2026-12-11: pages named Pretendard, Newsreader and IBM Plex Mono, and a
 * page whose font CDN did not answer, was blocked, or was offline fell to the system face, its type gone). They are served
 * from the app's own origin, /fonts/, and declared in every page before the page's own links, so the page's CDN link only
 * adds to them. A page with a font of its own still brings it as an asset or from a CDN, as before.
 * All are under the SIL Open Font License 1.1 (web/public/fonts/README.txt).
 */
export const FONT_FILES = ['pretendard-variable.woff2', 'newsreader.woff2', 'newsreader-italic.woff2', 'plexmono-400.woff2', 'plexmono-500.woff2'] as const;
const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';

/** The @font-face rules, laid on `origin`. Pretendard is declared under both names its stylesheets use. */
export function fontFaces(origin: string): string {
  const url = (f: string): string => `url(${origin}/fonts/${f}) format('woff2')`;
  const face = (family: string, f: string, style: string, weight: string, range = ''): string =>
    `@font-face{font-family:'${family}';src:${url(f)};font-style:${style};font-weight:${weight};font-display:swap${range ? `;unicode-range:${range}` : ''}}`;
  return [
    face('Pretendard', 'pretendard-variable.woff2', 'normal', '45 920'),
    face('Pretendard Variable', 'pretendard-variable.woff2', 'normal', '45 920'),
    face('Newsreader', 'newsreader.woff2', 'normal', '300 700', LATIN),
    face('Newsreader', 'newsreader-italic.woff2', 'italic', '300 700', LATIN),
    face('IBM Plex Mono', 'plexmono-400.woff2', 'normal', '400', LATIN),
    face('IBM Plex Mono', 'plexmono-500.woff2', 'normal', '500', LATIN),
  ].join('');
}

/** The page with those rules first in its <head>, so its own stylesheets come after and add to them. */
export function withFonts(html: string, origin: string): string {
  const style = `<style id="tiffin-fonts">${fontFaces(origin)}</style>`;
  const head = html.match(/<head[^>]*>/i);
  if (head && head.index !== undefined) { const at = head.index + head[0].length; return html.slice(0, at) + style + html.slice(at); }
  const root = html.match(/<html[^>]*>/i) ?? html.match(/<!doctype[^>]*>/i);
  if (root && root.index !== undefined) { const at = root.index + root[0].length; return html.slice(0, at) + style + html.slice(at); }
  return style + html;
}
