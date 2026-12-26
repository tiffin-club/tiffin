/*
 * The typefaces a page may name without bringing them: Pretendard (Korean and Latin sans), Newsreader (serif) and
 * IBM Plex Mono, all SIL OFL, served from the app's own files (web/public/assets/fonts). A page that names one gets its
 * stylesheet linked when it is served, so a model never writes a font into a page (it burned tokens doing so) and the
 * page calls no other site for them. Only the families a page names are linked, and an @font-face the page wrote for
 * one is left as it is. The files are versioned in their names, so they are kept for a year.
 */
export const FONT_DIR = '/assets/fonts/';

/** `source`: the same typeface where it comes from, for a browser that has no tiffin to ask (googlefonts.ts fontsFromSource). */
export const HOSTED_FONTS = [
  { family: 'Pretendard', css: 'pretendard-1.3.9.css', source: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css' },
  { family: 'Newsreader', css: 'newsreader-5.3.1.css', source: 'https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,200..800;1,6..72,200..800&amp;display=swap' },
  { family: 'IBM Plex Mono', css: 'ibm-plex-mono-5.3.2.css', source: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&amp;display=swap' },
] as const;

/** Whether a page names a hosted family. */
export const names = (html: string, family: string): boolean => new RegExp(`\\b${family.replace(/ /g, '[ _+-]')}\\b`, 'i').test(html);
/** The page with a stylesheet linked, in its head, for each hosted family it names. */
export function withFonts(html: string): string {
  const links = HOSTED_FONTS
    .filter((f) => names(html, f.family) && !html.includes(FONT_DIR + f.css))
    .map((f) => `<link rel="stylesheet" href="${FONT_DIR}${f.css}">`).join('');
  if (!links) return html;
  const head = html.match(/<head\b[^>]*>/i);
  if (head && head.index !== undefined) { const i = head.index + head[0].length; return html.slice(0, i) + links + html.slice(i); }
  const root = html.match(/<html\b[^>]*>/i) ?? html.match(/<!doctype[^>]*>/i);
  if (root && root.index !== undefined) { const i = root.index + root[0].length; return html.slice(0, i) + links + html.slice(i); }
  return links + html;
}

/** What an agent that makes a page is told about them (the in-app makers, the connector, the plugin's skill). */
export const FONTS_NOTE = 'Pretendard (Korean and Latin sans), Newsreader (serif) and IBM Plex Mono are already hosted: name them in font-family and write no @font-face, no font file and no font as data for them';
