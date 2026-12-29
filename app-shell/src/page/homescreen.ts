/*
 * A work put on a Home Screen stands there as itself: its own name, its cover as the icon, and a press opens it, not the
 * Lounge. A browser reads that from the manifest and the two Apple tags of the page its link opens (share.ts puts them
 * there); every other page keeps tiffin's own (app.ts MANIFEST, web/index.html).
 *
 * It says nothing to whom the work does not play for: asked for by its id alone, a work that is not in the Lounge answers
 * with tiffin's own manifest, as one that does not exist does. The link's key (link.ts) is in the manifest of whoever came
 * by that key, in the one address the icon opens, and in no picture's address. A browser asks for a manifest with no
 * cookie, so an owner's own work is asked for by its files key (link.ts), as whoever plays it already holds: it opens no link.
 */
import { ICON_FILE, ICON_SIDE } from './card.js';
import { filesKey, filesOpen, linkOpens, playsFor, type LinkEnv } from './link.js';

export const MANIFEST_PATH = '/manifest.webmanifest';
export interface Work { id: string; made_by: string; lounge_at: number | null; link_gen: number; title: string; cover: string | null; color?: string | null; updated_at: number }
export interface HomeScreen { /** Where its manifest is asked for. */ manifest: string; /** Its icon; null where it has no cover, and tiffin's stands. */ icon: string | null; /** The address a press opens. */ opens: string }

/** What the page of a work's link says of it to a Home Screen, for someone it plays for; `key` is said only where it opens the work. */
export async function homeScreenOf(env: LinkEnv, work: Work, key: string | null): Promise<HomeScreen> {
  const live = key && await linkOpens(env, work, key) ? `&k=${encodeURIComponent(key)}` : '', files = work.lounge_at === null ? await filesKey(env, work.id, work.link_gen) : null;
  return {
    manifest: `${MANIFEST_PATH}?p=${work.id}${live || (files ? `&f=${files}` : '')}`,
    icon: work.cover ? `/play/${work.id}/${files ? `~${files}/` : ''}${ICON_FILE}?v=${work.updated_at.toString(36)}` : null,
    opens: `/?p=${work.id}${live}`,
  };
}

/** Whether a work's name may be said to who asks for its manifest: whom it plays for, or who holds its files key. */
export const mayKeep = async (env: LinkEnv & { DB: D1Database }, work: Work, key: string | null, files: string | null, viewer: () => Promise<string | null>): Promise<boolean> =>
  work.lounge_at !== null || (files !== null && await filesOpen(env, work, files)) || await playsFor(env, work, await viewer(), key);

/** A work's manifest: an app of its own beside tiffin's and every other work's (`id`), over the whole of the app (`scope`), so signing in and going on to another work stay in it. */
export const appManifestOf = (work: Work, name: string, on: HomeScreen, icons: unknown): string => JSON.stringify({
  id: `/?p=${work.id}`, name, short_name: name, start_url: on.opens, scope: '/', display: 'standalone',
  background_color: /^#[0-9a-f]{6}$/i.test(work.color ?? '') ? work.color : '#111112', theme_color: '#111112',
  icons: on.icon ? ['any', 'maskable'].map((purpose) => ({ src: on.icon, sizes: `${ICON_SIDE}x${ICON_SIDE}`, type: 'image/png', purpose })) : icons,
});

/** The shell with a work's three in place of tiffin's (web/index.html). */
export const homeScreenShell = (html: string, name: string, on: HomeScreen): string => html
  .replace('<meta name="apple-mobile-web-app-title" content="tiffin">', () => `<meta name="apple-mobile-web-app-title" content="${name}">`)
  .replace('<link rel="manifest" href="/manifest.webmanifest">', () => `<link rel="manifest" href="${on.manifest.replace(/&/g, '&amp;')}">`)
  .replace('<link rel="apple-touch-icon" href="/apple-touch-icon.png">', (own) => (on.icon ? `<link rel="apple-touch-icon" href="${on.icon}">` : own));
