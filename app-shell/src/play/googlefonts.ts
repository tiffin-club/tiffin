/*
 * Google Fonts, kept by tiffin (owner 12-21: "폰트도 미리 프리셋으로"). A page that links a Google Fonts stylesheet
 * (<link href="https://fonts.googleapis.com/css2?family=...">, or @import of one in its own <style>) gets the same
 * typefaces from tiffin itself: at upload tiffin reads that stylesheet and its font files once, keeps them under
 * /assets/fonts/g/ (R2 fonts/g/), and the page's link is pointed there. So the page looks as it was made and still
 * reaches no server when it plays. One font file is kept once for every page that names it.
 *
 * Presets: the families most pages ask for can also be named in font-family alone, with no link, like the three the app
 * ships (src/play/fonts.ts); their stylesheet is read from Google the first time anyone asks for it.
 *
 * Only fonts.googleapis.com is read for a stylesheet and only fonts.gstatic.com for a font file. The page as sent is kept
 * for export (sent.html, src/page/bundle.ts); only index.html is pointed home.
 */

import { HOSTED_FONTS, names } from './fonts.js';

export const GOOGLE_DIR = '/assets/fonts/g/';
const KEY = 'fonts/g/';
/** What Google is asked as, so it answers with woff2 and unicode ranges, as it would Safari on an iPhone. */
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const CSS_MAX = 512 * 1024;
const FILE_MAX = 3 * 1024 * 1024;
/** Font files one stylesheet may bring (a Korean or Japanese family is a hundred or more slices). */
const FILES_MAX = 300;
const BYTES_MAX = 24 * 1024 * 1024;

/**
 * The preset families: name → the css2 family argument that gives its whole range. All SIL OFL (or Apache 2.0 for the
 * Roboto set), as Google Fonts lists them. Their stylesheets are /assets/fonts/g/<slug>.css.
 */
export const PRESETS: Readonly<Record<string, string>> = {
  'Inter': 'Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900',
  'Inter Tight': 'Inter+Tight:ital,wght@0,100..900;1,100..900',
  'Roboto': 'Roboto:ital,wght@0,100..900;1,100..900',
  'Roboto Mono': 'Roboto+Mono:ital,wght@0,100..700;1,100..700',
  'Roboto Condensed': 'Roboto+Condensed:ital,wght@0,100..900;1,100..900',
  'Open Sans': 'Open+Sans:ital,wght@0,300..800;1,300..800',
  'Montserrat': 'Montserrat:ital,wght@0,100..900;1,100..900',
  'Poppins': 'Poppins:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400',
  'Lato': 'Lato:ital,wght@0,300;0,400;0,700;0,900;1,400',
  'Nunito': 'Nunito:ital,wght@0,200..1000;1,200..1000',
  'Raleway': 'Raleway:ital,wght@0,100..900;1,100..900',
  'Work Sans': 'Work+Sans:ital,wght@0,100..900;1,100..900',
  'DM Sans': 'DM+Sans:ital,opsz,wght@0,9..40,100..1000;1,9..40,100..1000',
  'DM Serif Display': 'DM+Serif+Display:ital@0;1',
  'DM Mono': 'DM+Mono:ital,wght@0,300;0,400;0,500;1,400',
  'Manrope': 'Manrope:wght@200..800',
  'Outfit': 'Outfit:wght@100..900',
  'Plus Jakarta Sans': 'Plus+Jakarta+Sans:ital,wght@0,200..800;1,200..800',
  'Space Grotesk': 'Space+Grotesk:wght@300..700',
  'Space Mono': 'Space+Mono:ital,wght@0,400;0,700;1,400',
  'JetBrains Mono': 'JetBrains+Mono:ital,wght@0,100..800;1,100..800',
  'Fira Code': 'Fira+Code:wght@300..700',
  'IBM Plex Sans': 'IBM+Plex+Sans:ital,wght@0,100..700;1,100..700',
  'IBM Plex Serif': 'IBM+Plex+Serif:ital,wght@0,300;0,400;0,500;0,600;1,400',
  'Sora': 'Sora:wght@100..800',
  'Syne': 'Syne:wght@400..800',
  'Archivo': 'Archivo:ital,wght@0,100..900;1,100..900',
  'Barlow': 'Barlow:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400',
  'Barlow Condensed': 'Barlow+Condensed:wght@300;400;500;600;700',
  'Oswald': 'Oswald:wght@200..700',
  'Bebas Neue': 'Bebas+Neue',
  'Anton': 'Anton',
  'Rubik': 'Rubik:ital,wght@0,300..900;1,300..900',
  'Unbounded': 'Unbounded:wght@200..900',
  'Playfair Display': 'Playfair+Display:ital,wght@0,400..900;1,400..900',
  'Fraunces': 'Fraunces:ital,opsz,wght@0,9..144,100..900;1,9..144,100..900',
  'Cormorant Garamond': 'Cormorant+Garamond:ital,wght@0,300..700;1,300..700',
  'EB Garamond': 'EB+Garamond:ital,wght@0,400..800;1,400..800',
  'Instrument Serif': 'Instrument+Serif:ital@0;1',
  'Libre Baskerville': 'Libre+Baskerville:ital,wght@0,400;0,700;1,400',
  'Lora': 'Lora:ital,wght@0,400..700;1,400..700',
  'Merriweather': 'Merriweather:ital,opsz,wght@0,18..144,300..900;1,18..144,300..900',
  'Source Serif 4': 'Source+Serif+4:ital,opsz,wght@0,8..60,200..900;1,8..60,200..900',
  'Crimson Pro': 'Crimson+Pro:ital,wght@0,200..900;1,200..900',
  'Caveat': 'Caveat:wght@400..700',
  'Press Start 2P': 'Press+Start+2P',
  'VT323': 'VT323',
  'Orbitron': 'Orbitron:wght@400..900',
  'Noto Sans KR': 'Noto+Sans+KR:wght@100..900',
  'Noto Serif KR': 'Noto+Serif+KR:wght@200..900',
};

export const slugOf = (family: string): string => family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const BY_SLUG = new Map(Object.keys(PRESETS).map((f) => [slugOf(f), f]));

/** What an agent that makes a page is told about them. */
export const GOOGLE_FONTS_NOTE = `Google Fonts work as written: link its stylesheet (fonts.googleapis.com/css2) as you would anywhere, and tiffin keeps a copy of it and its font files and serves them itself, so the page looks the same and still reaches no server. These are kept ready and need only their name in font-family, no link: ${Object.keys(PRESETS).join(', ')}`;

const GOOGLE_CSS = /^https:\/\/fonts\.googleapis\.com\/css2?\?/i;
const LINK = /<link\b[^>]*>/gi;
const G = `https:\\/\\/fonts\\.googleapis\\.com\\/css2?\\?`;
/** @import of a Google stylesheet: url("…"), url(…) or "…"; the address is groups 2, 3 or 5. */
const IMPORT = new RegExp(`@import\\s+(?:url\\(\\s*(["'])(${G}[^"']+)\\1\\s*\\)|url\\(\\s*(${G}[^)\\s]+)\\s*\\)|(["'])(${G}[^"']+)\\4)\\s*;?`, 'gi');
const importOf = (m: RegExpMatchArray | string[]): string => (m[2] ?? m[3] ?? m[5] ?? '').replace(/&amp;/g, '&');
const hrefOf = (tag: string): string | null => {
  const m = tag.match(/\bhref\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
  return m ? (m[2] ?? m[3] ?? m[4] ?? '').replace(/&amp;/g, '&') : null;
};
const relOf = (tag: string): string => (tag.match(/\brel\s*=\s*["']?([^"'>]+)/i)?.[1] ?? '').toLowerCase();
const preconnect = (tag: string): boolean => /\b(?:preconnect|dns-prefetch)\b/.test(relOf(tag)) && /fonts\.(?:googleapis|gstatic)\.com/i.test(hrefOf(tag) ?? '');

/** Every Google Fonts stylesheet the html asks for, by link or by @import, as written. */
export function googleFontUrls(html: string): string[] {
  const out = new Set<string>();
  for (const tag of html.match(LINK) ?? []) { const h = hrefOf(tag); if (h && GOOGLE_CSS.test(h) && /stylesheet|preload/.test(relOf(tag))) out.add(h); }
  for (const m of html.matchAll(IMPORT)) out.add(importOf(m));
  return [...out];
}

const hex = async (s: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, '0')).join('');
/** One stylesheet's name under /assets/fonts/g/: the same address always gives the same name. */
export const nameOfUrl = async (u: string): Promise<string> => 'u-' + (await hex(u.trim())).slice(0, 24);

type Get = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Reads one Google stylesheet and its font files and keeps them: the stylesheet at fonts/g/<name>.css with its font
 * addresses pointed home, each font at fonts/g/f/<sha>.<ext>. Already kept: nothing is read again. False when Google
 * did not give it, or it is past what one stylesheet may bring.
 */
export async function keepGoogle(r2: R2Bucket, name: string, cssUrl: string, get: Get = fetch): Promise<boolean> {
  if (await r2.head(KEY + name + '.css')) return true;
  if (!GOOGLE_CSS.test(cssUrl)) return false;
  let css: string;
  try {
    const r = await get(cssUrl, { headers: { 'user-agent': SAFARI, accept: 'text/css,*/*;q=0.1' } });
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('text/css')) return false;
    css = await r.text();
  } catch { return false; }
  if (!css.trim() || css.length > CSS_MAX) return false;
  const files = [...new Set([...css.matchAll(/url\(\s*["']?(https:\/\/fonts\.gstatic\.com\/[^"')\s]+)["']?\s*\)/gi)].map((m) => m[1]!))];
  if (!files.length || files.length > FILES_MAX) return false;
  const home = new Map<string, string>();
  let bytes = 0;
  for (let i = 0; i < files.length; i += 12) {
    const got = await Promise.all(files.slice(i, i + 12).map(async (u) => {
      const ext = (u.match(/\.(woff2|woff|ttf|otf)(?:$|\?)/i)?.[1] ?? 'woff2').toLowerCase();
      const file = (await hex(new URL(u).pathname)).slice(0, 32) + '.' + ext;
      if (await r2.head(KEY + 'f/' + file)) return { u, file, n: 0 };
      try {
        const r = await get(u, { headers: { 'user-agent': SAFARI } });
        if (!r.ok) return null;
        const b = new Uint8Array(await r.arrayBuffer());
        if (!b.length || b.length > FILE_MAX) return null;
        await r2.put(KEY + 'f/' + file, b, { httpMetadata: { contentType: 'font/' + ext } });
        return { u, file, n: b.length };
      } catch { return null; }
    }));
    if (got.some((g) => !g)) return false;
    for (const g of got) { home.set(g!.u, g!.file); bytes += g!.n; }
    if (bytes > BYTES_MAX) return false;
  }
  const kept = css.replace(/url\(\s*["']?(https:\/\/fonts\.gstatic\.com\/[^"')\s]+)["']?\s*\)/gi, (_, u: string) => `url(${GOOGLE_DIR}f/${home.get(u)})`);
  await r2.put(KEY + name + '.css', `/* Google Fonts, kept by tiffin from ${cssUrl.replace(/\*\//g, '')} */\n` + kept, { httpMetadata: { contentType: 'text/css; charset=utf-8' } });
  return true;
}

/**
 * The html with every Google Fonts stylesheet pointed at tiffin's copy (kept now if it was not), and its preconnects
 * dropped. A stylesheet Google did not give is taken out, and said: the page then shows its fallback typeface.
 */
export async function withGoogleHome(r2: R2Bucket, html: string, get: Get = fetch): Promise<{ html: string; advice: string[] }> {
  const urls = googleFontUrls(html);
  const pre = (html.match(LINK) ?? []).filter(preconnect);
  if (!urls.length && !pre.length) return { html, advice: [] };
  const homeOf = new Map<string, string | null>();
  for (const u of urls) {
    const name = await nameOfUrl(u);
    homeOf.set(u, (await keepGoogle(r2, name, u, get)) ? `${GOOGLE_DIR}${name}.css` : null);
  }
  const advice = [...homeOf].filter(([, h]) => !h).map(([u]) => `Google Fonts did not give ${u.slice(0, 120)}, so its link was taken out and the page shows its fallback typeface; send the font files with the page instead`);
  let out = html.replace(LINK, (tag) => {
    if (preconnect(tag)) return '';
    const h = hrefOf(tag);
    if (!h || !homeOf.has(h)) return tag;
    const home = homeOf.get(h);
    return home ? `<link rel="stylesheet" href="${home}">` : '';
  });
  out = out.replace(IMPORT, (...m: string[]) => {
    const home = homeOf.get(importOf(m));
    return home ? `@import url("${home}");` : '';
  });
  return { html: out, advice };
}

/** The preset families a page names in font-family (or the font shorthand) without a link of its own. */
export function namedPresets(html: string): string[] {
  const said = [...html.matchAll(/font(?:-family)?\s*:\s*([^;}{<]+)/gi)].map((m) => m[1]!).join(',');
  const fam = new Set<string>();
  for (const part of said.split(',')) {
    const f = part.replace(/!important/i, '').trim().replace(/^.*?\s(["'])/, '$1').replace(/^["']|["']$/g, '').trim();
    for (const p of Object.keys(PRESETS)) if (f.toLowerCase() === p.toLowerCase() || f.toLowerCase().endsWith(' ' + p.toLowerCase())) fam.add(p);
  }
  return [...fam].filter((f) => !html.includes(`${GOOGLE_DIR}${slugOf(f)}.css`));
}

/** The page with a stylesheet linked, in its head, for each preset family it names (played, never stored). */
export function withPresets(html: string): string {
  const links = namedPresets(html).map((f) => `<link rel="stylesheet" href="${GOOGLE_DIR}${slugOf(f)}.css">`).join('');
  if (!links) return html;
  const head = html.match(/<head\b[^>]*>/i);
  if (head && head.index !== undefined) { const i = head.index + head[0].length; return html.slice(0, i) + links + html.slice(i); }
  return links + html;
}

/**
 * The page with its typefaces from where they come from, for a browser that has no tiffin to ask (preview_page, played in
 * C-Side): each stylesheet tiffin kept is asked of Google again, by the address the page as sent (`was`) gave, and a preset
 * it only names is linked. What Google did not give is already out of `html`, and stays out.
 */
export async function fontsFromSource(html: string, was: string): Promise<string> {
  let out = html;
  for (const u of googleFontUrls(was)) out = out.replaceAll(`${GOOGLE_DIR}${await nameOfUrl(u)}.css`, () => u.replace(/&/g, '&amp;'));
  const links = [...namedPresets(html).map((f) => `https://fonts.googleapis.com/css2?family=${PRESETS[f]}&amp;display=swap`), ...HOSTED_FONTS.filter((f) => names(html, f.family)).map((f) => f.source)]
    .map((href) => `<link rel="stylesheet" href="${href}">`).join('');
  const head = html.match(/<head\b[^>]*>/i) ? out.match(/<head\b[^>]*>/i) : null;
  return !links ? out : head?.index !== undefined ? out.slice(0, head.index + head[0].length) + links + out.slice(head.index + head[0].length) : links + out;
}

const CORS = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin', 'x-content-type-options': 'nosniff' };

/** /assets/fonts/g/...: a kept stylesheet or font file; a preset's stylesheet is read from Google the first time. */
export async function googleFontFile(r2: R2Bucket | undefined, path: string, get: Get = fetch): Promise<Response | null> {
  if (!path.startsWith(GOOGLE_DIR)) return null;
  const rest = path.slice(GOOGLE_DIR.length);
  if (!r2 || !/^(?:f\/[0-9a-f]{32}\.(?:woff2|woff|ttf|otf)|[a-z0-9-]{1,40}\.css)$/.test(rest)) return new Response('Not found', { status: 404, headers: CORS });
  let o = await r2.get(KEY + rest);
  if (!o && rest.endsWith('.css') && !rest.startsWith('u-')) {
    const family = BY_SLUG.get(rest.slice(0, -4));
    if (family && (await keepGoogle(r2, rest.slice(0, -4), `https://fonts.googleapis.com/css2?family=${PRESETS[family]}&display=swap`, get))) o = await r2.get(KEY + rest);
  }
  if (!o) return new Response('Not found', { status: 404, headers: { ...CORS, 'cache-control': 'no-store' } });
  return new Response(o.body, { headers: { ...CORS, 'content-type': o.httpMetadata?.contentType ?? (rest.endsWith('.css') ? 'text/css; charset=utf-8' : 'font/woff2'), 'cache-control': 'public, max-age=31536000, immutable' } });
}
