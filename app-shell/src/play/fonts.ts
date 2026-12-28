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

/*
 * A page read in Japanese or Chinese (src/play/tongue.ts) has its characters from the person's device, which has them in that
 * tongue's own forms and in every weight. The typefaces kept here come in slices by character, and a page put into one of
 * those tongues would ask for dozens of them, and wait, for characters its maker never set.
 */
const DEVICE = '?han=device';
/** Chinese characters, kana, their punctuation and their full-width forms. */
const HAN = [[0x2e80, 0x30ff], [0x31c0, 0x9fff], [0xf900, 0xfaff], [0xfe30, 0xfe4f], [0xff00, 0xffef], [0x20000, 0x3ffff]] as const;
/** The page asking for its typefaces without them. */
export const hanFromDevice = (html: string): string => html.replace(/\/assets\/fonts\/[\w./-]+\.css(?=["')])/g, (css) => css + DEVICE);
/** A stylesheet of typefaces without them; a slice of nothing else is left out. */
export function withoutHan(css: string): string {
  return css.replace(/@font-face\s*\{[^}]*\}/g, (face) => {
    const said = /unicode-range:\s*([^;}]+)/i.exec(face)?.[1];
    if (!said) return face;
    const left = said.split(',').map((r) => r.trim()).flatMap((r) => {
      const m = /^U\+([0-9a-f]+)(?:-([0-9a-f]+))?$/i.exec(r);
      if (!m) return [r];
      const from = parseInt(m[1]!, 16), to = parseInt(m[2] ?? m[1]!, 16);
      if (!HAN.some(([a, b]) => from <= b && to >= a)) return [r];
      return HAN.reduce<number[][]>((all, [a, b]) => all.flatMap(([f, t]) => (f! > b || t! < a ? [[f!, t!]] : [[f!, a - 1], [b + 1, t!]].filter(([x, y]) => x! <= y!))), [[from, to]])
        .map(([f, t]) => `U+${f!.toString(16)}${f === t ? '' : '-' + t!.toString(16)}`);
    });
    return left.length ? face.replace(said, () => left.join(', ')) : '';
  });
}
/** What is answered for one of these files, as it was asked for. */
export async function deviceHan(url: URL, r: Response): Promise<Response> {
  if (!r.ok || url.search !== DEVICE || !url.pathname.endsWith('.css')) return r;
  const headers = new Headers(r.headers);
  headers.delete('content-length'); headers.delete('etag');
  return new Response(withoutHan(await r.text()), { headers });
}

/** What an agent that makes a page is told about them (the in-app makers, the connector, the plugin's skill). */
export const FONTS_NOTE = 'Pretendard (Korean and Latin sans), Newsreader (serif) and IBM Plex Mono are already hosted: name them in font-family and write no @font-face, no font file and no font as data for them';
