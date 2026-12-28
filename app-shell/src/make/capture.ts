import { privateHost } from '../play/serve.js';
import { CSIDE_MS } from './critic.js';

/*
 * Capture: when a page is made, tiffin's browser, C-Side, opens the pages that were found for its subject
 * and keeps the photographs they show, as the browser received them. They become the page's own files (assets/web-N.jpg),
 * brought home when it is made, so a page plays with nothing to reach (src/page/bundle.ts). C-Side is bound only where the
 * owner has set it up (staging); without it a page has no pictures of the web and is made with type, CSS and SVG.
 *
 * The pages are opened as a sharp screen sees them (two device pixels to one), so a page that picks a picture by the
 * screen hands over its sharp one; which version of each is kept is the box's (cside/box/pictures.mjs).
 *
 * Pictures are material like any other thing read: what they are called says nothing the page may trust, and the page
 * names none but these (src/page/make.ts).
 */
export interface CSideEnv { /** A person's captures a day (src/make/held.ts looksADay). */ LOOKS_PER_DAY?: string; CSIDE?: Fetcher }

/** One photograph captured: its file name in the page, where it came from, and what the page said it shows. */
export interface Picture { readonly name: string; readonly type: string; readonly base64: string; readonly alt: string; readonly from: string; readonly w: number; readonly h: number }

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };
/** The most pages opened for one page, and pictures kept in all. */
export const PAGES_AT_MOST = 4, PICTURES_AT_MOST = 8;

interface Out { ok?: boolean; url?: string; outputs?: unknown[] }
interface Seen { src?: unknown; alt?: unknown; w?: unknown; h?: unknown; type?: unknown; b64?: unknown }

/** An address C-Side may open: https, public, no credentials. */
export function openable(u: unknown): URL | null {
  try { const x = new URL(String(u)); return x.protocol === 'https:' && !x.username && !x.password && !privateHost(x.hostname) ? x : null; } catch { return null; }
}

/**
 * The pictures of the pages given, one box for the make (`box`), at most PICTURES_AT_MOST, the larger first, each once.
 * Never throws: a box that is down, slow or refused gives no pictures, and the page is made without them.
 */
export async function capture(env: CSideEnv, box: string, urls: readonly string[], want: { kind?: 'logo' | 'portrait'; about?: string } = {}): Promise<Picture[]> {
  if (!env.CSIDE) return [];
  const pages = [...new Set(urls.map((u) => openable(u)?.href).filter((h): h is string => !!h))].slice(0, PAGES_AT_MOST);
  if (!pages.length) return [];
  let outs: Out[];
  try {
    const r = await env.CSIDE.fetch('https://cside/load', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-box': box.replace(/[^\w-]/g, '').slice(0, 80) },
      body: JSON.stringify({ loads: pages.map((url) => ({ url, net: 'open', settleMs: 4000, viewport: { width: 1280, height: 900, deviceScaleFactor: 2 }, steps: [{ pictures: { max: 6, ...(want.kind ? { kind: want.kind } : {}), ...(want.about ? { about: want.about } : {}) } }] })) }),
      signal: AbortSignal.timeout(CSIDE_MS),
    });
    if (!r.ok) return [];
    outs = ((await r.json()) as { outs?: Out[] }).outs ?? [];
  } catch { return []; }

  const seen = new Set<string>(), found: Omit<Picture, 'name'>[] = [];
  for (const o of outs) {
    if (!o?.ok || !Array.isArray(o.outputs) || !Array.isArray(o.outputs[0])) continue;
    for (const p of o.outputs[0] as Seen[]) {
      const type = String(p.type), b64 = typeof p.b64 === 'string' ? p.b64 : '', src = openable(p.src);
      if (!EXT[type] || !b64 || !src || seen.has(src.href)) continue;
      seen.add(src.href);
      found.push({ type, base64: b64, alt: String(p.alt ?? '').replace(/\s+/g, ' ').trim().slice(0, 160), from: src.href, w: Number(p.w) | 0, h: Number(p.h) | 0 });
    }
  }
  // With a want, the box has already put what was asked for first: keep its order.
  return (want.kind || want.about ? found : found.sort((a, b) => b.w * b.h - a.w * a.h)).slice(0, PICTURES_AT_MOST).map((p, i) => ({ ...p, name: `web-${i + 1}.${EXT[p.type]}` }));
}
