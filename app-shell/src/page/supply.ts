import { capture, openable, type CSideEnv } from '../make/capture.js';
import { hold } from '../make/held.js';
import { SCRIPT_HOSTS } from '../play/serve.js';
import { quoted } from '../safety/outside.js';
import type { Fault } from '../track/character.js';

/*
 * Pictures for pages made outside tiffin (owner 12-11): of the pages Hermes and connected apps published on staging,
 * 1 in 18 showed a photograph, against 4 in 9 of tiffin's own, whose scout brings them. Such an agent may never think of
 * look_at_page, so where C-Side is bound tiffin opens the pages the page itself cites, holds the photographs they show, and
 * sends the page back with their ids. Whether a photograph belongs on it stays the agent's call: it uses them, or
 * says <meta name="tiffin-pictures" content="none">. No model is called, and nothing outside C-Side is fetched.
 */
const NOT_SOURCES = new Set<string>([...SCRIPT_HOSTS, 'fonts.googleapis.com', 'fonts.gstatic.com', 'www.w3.org']);
const PHOTO = /\.(jpe?g|png|webp|avif|gif)$/i;
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };

/** The pages a page cites: its links, then any https address in its data; public https, no library or font host, each once. */
export function citedPages(html: string, data: unknown): string[] {
  const out = new Set<string>();
  const add = (u: string): void => { const x = openable(u.replace(/&amp;/g, '&')); if (x && !NOT_SOURCES.has(x.hostname)) out.add(x.href); };
  for (const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["'](https:[^"']+)["']/gi)) add(m[1]!);
  for (const m of JSON.stringify(data ?? null).matchAll(/"(https:\/\/[^"\\\s]+)"/g)) add(m[1]!);
  return [...out];
}

/**
 * The fault that sends a page back for its pictures, or null to let it through: only for Hermes ('hermes') and connected
 * apps ('app:…'), only where C-Side is bound, only when the page shows no photograph and has not said it needs none, and
 * only when its cited pages gave something to keep.
 */
export async function pictureFault(env: CSideEnv & { R2: R2Bucket }, person: string, by: string, html: string, data: unknown, assetNames: readonly string[]): Promise<Fault | null> {
  if (!env.CSIDE || !(by === 'hermes' || by.startsWith('app:'))) return null;
  if (assetNames.some((n) => PHOTO.test(n)) || /<meta\s+name=["']tiffin-pictures["']\s+content=["']none["']/i.test(html)) return null;
  const pages = citedPages(html, data);
  if (!pages.length) return null;
  const pics = await capture(env, 'pub-' + person, pages);
  if (!pics.length) return null;
  const ids = await hold(env.R2, person, pics);
  const lines = pics.map((p, i) => `assets/${ids[i]}.${EXT[p.type]}: "${quoted(p.alt, 160).replace(/"/g, "'") || 'no caption'}" (${p.w}x${p.h}), from ${new URL(p.from).hostname}`);
  return {
    code: 'NO_PICTURE', at: 'page',
    says: `the page shows no photograph, and the pages it cites have these, held for an hour: ${lines.join('; ')}. Publish it again with the ones that serve it, large, where they carry the story (in html as assets/<id>.<ext>; a connected app also lists each as an asset {"name": "<id>.<ext>", "capture": "<id>"}), or, when no photograph belongs on this page, with <meta name="tiffin-pictures" content="none"> in its head`,
  };
}
