/*
 * A work on a Home Screen opens that work, by its own name and picture: its address in the app names a manifest of its own.
 * Safari reads the manifest a document is served with, once, as it is read in, and never one put in its place later, so the
 * server names it (share.ts). A work the asker may not see is not named: its manifest still opens the address it was asked
 * for, as tiffin.
 */
import { titleParts } from '../../web/src/titleparts.js';
import { ICON, ICON_FILE } from './card.js';
import type { PageRow } from './share.js';

const KEY = /^[0-9a-z]{1,12}\.[A-Za-z0-9_-]{43}$/;
const kOf = (key: string | null): string => (key && KEY.test(key) ? `&k=${encodeURIComponent(key)}` : '');
/** The app as its manifest says it: its own dark, and its mark in the middle, small enough to sit inside a maskable icon's circle. */
export const APP = { name: 'tiffin', short_name: 'tiffin', description: 'A social feed you can touch', start_url: '/', display: 'standalone', background_color: '#111112', theme_color: '#111112', lang: 'en',
  icons: ['192', '512'].flatMap((n) => ['any', 'maskable'].map((purpose) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose }))) } as const;

/** Its picture there, at an address of its own for each change; a private work's behind the key it is opened by. Null where it has no cover. */
const iconOf = (r: PageRow, key: string | null): string | null => (r.cover ? `/play/${r.id}/${ICON_FILE}?v=${r.updated_at.toString(36)}${r.lounge_at === null ? kOf(key) : ''}` : null);

/** The manifest of the work at that address; tiffin's own name and mark, opening the same address, where the asker may not see it. */
export function workManifest(id: string, r: PageRow | null, key: string | null): object {
  const own = r && iconOf(r, key), start_url = `/?p=${id}${kOf(key)}`, at = { id: `/?p=${id}`, start_url, scope: '/' };
  if (!r) return { ...APP, ...at };
  const { lang: _, description: __, ...app } = APP;
  return { ...app, ...at, name: r.title, short_name: titleParts(r.title).name, ...(r.color && /^#[0-9a-f]{6}$/i.test(r.color) ? { background_color: r.color } : {}),
    ...(own ? { icons: ['any', 'maskable'].map((purpose) => ({ src: own, sizes: `${ICON}x${ICON}`, type: 'image/png', purpose })) } : {}) };
}

/** The shell's head as that work's: its manifest, and for an iPhone its name and picture. Asked for with the cookie, or its maker's own would be nobody's. */
export function asWork(html: string, r: PageRow, name: string, key: string | null, esc: (s: string) => string): string {
  const icon = iconOf(r, key);
  return html.replace(/<link rel="manifest"[^>]*>/, () => `<link rel="manifest" href="${esc(`/manifest.webmanifest?p=${r.id}${kOf(key)}`)}" crossorigin="use-credentials">`)
    .replace(/<meta name="apple-mobile-web-app-title"[^>]*>/, () => `<meta name="apple-mobile-web-app-title" content="${esc(titleParts(name).name)}">`)
    .replace(/<link rel="apple-touch-icon"[^>]*>/, (was) => (icon ? `<link rel="apple-touch-icon" href="${esc(icon)}">` : was));
}
