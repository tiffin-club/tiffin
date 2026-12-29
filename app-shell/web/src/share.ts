/** What a window offers for sharing: the share sheet where it has one, the clipboard where it may. */
export interface Sharer { share?: (data: { title: string; url: string }) => Promise<void>; clipboard?: { writeText: (text: string) => Promise<void> } }

/**
 * Shares a page's link: the share sheet first; a closed sheet is the person's own answer and is silent, while a refused or
 * missing one falls to the clipboard. 'failed' is for when nothing could be done, and is said.
 */
export async function shareLink(nav: Sharer, link: { title: string; url: string }): Promise<'shared' | 'cancelled' | 'copied' | 'failed'> {
  if (nav.share) {
    try { await nav.share(link); return 'shared'; }
    catch (e) { if ((e as { name?: string } | null)?.name === 'AbortError') return 'cancelled'; }
  }
  try { await nav.clipboard!.writeText(link.url); return 'copied'; } catch { return 'failed'; }
}

/** X's own composer (its web intent), with a work's name and its link in it; the X app takes the address where a phone has it. */
export const xPost = (name: string, url: string): string => `https://x.com/intent/tweet?text=${encodeURIComponent(name)}&url=${encodeURIComponent(url)}`;

/*
 * What a page may hand to the phone's share sheet or the clipboard, by the app (phone.ts). The page says it, and the app reads
 * it: words of a length, an https link, and pictures that are pictures by their own first bytes, never by the name or type the
 * page gave them. The bridge holds the page to the same limits first, so a page hears no from canShare (src/play/bridge.client.js).
 */
export const PICTURES_MAX = 4, PICTURES_BYTES = 10 * 1024 * 1024, WORDS_MAX = 5000;
const starts = (b: Uint8Array, at: number, ...with_: number[]): boolean => with_.every((x, i) => b[at + i] === x);
const KINDS: readonly [type: string, ext: string, is: (b: Uint8Array) => boolean][] = [
  ['image/png', 'png', (b) => starts(b, 0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)],
  ['image/jpeg', 'jpg', (b) => starts(b, 0, 0xff, 0xd8, 0xff)],
  ['image/webp', 'webp', (b) => starts(b, 0, 0x52, 0x49, 0x46, 0x46) && starts(b, 8, 0x57, 0x45, 0x42, 0x50)],
];
function picture(x: unknown, i: number): File | null {
  const { name, bytes } = (x ?? {}) as { name?: unknown; bytes?: unknown };
  if (!(bytes instanceof ArrayBuffer)) return null;
  const b = new Uint8Array(bytes), kind = KINDS.find(([, , is]) => is(b));
  if (!kind) return null;
  const said = (typeof name === 'string' ? name : '').replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60);
  return new File([b], `${said || `picture-${i + 1}`}.${kind[1]}`, { type: kind[0] });
}
/** An address of the page's own frame is of no use to anyone else: `link` is the one that opens the page. */
const outward = (u: string, link: string): string | null => {
  try { const x = new URL(u), own = new URL(link); return x.origin === own.origin && x.pathname.startsWith('/play/') ? link : x.protocol === 'https:' ? x.href : null; } catch { return null; }
};

export interface Shared { title?: string; text?: string; url?: string; files?: File[] }
/** What a page asked to share, read; null where any of it may not go. */
export function sharedOf(m: { title?: unknown; text?: unknown; url?: unknown; files?: unknown }, link: string): Shared | null {
  const out: Shared = {};
  for (const k of ['title', 'text'] as const) if (m[k] !== undefined) { if (typeof m[k] !== 'string' || m[k].length > WORDS_MAX) return null; out[k] = m[k]; }
  if (m.url !== undefined) { const u = typeof m.url === 'string' ? outward(m.url, link) : null; if (!u) return null; out.url = u; }
  const files = Array.isArray(m.files) ? m.files as { bytes?: unknown }[] : [];
  if (files.length > PICTURES_MAX || files.reduce((n, f) => n + (f?.bytes instanceof ArrayBuffer ? f.bytes.byteLength : 0), 0) > PICTURES_BYTES) return null;
  if (files.length) { const read = files.map(picture); if (read.some((f) => !f)) return null; out.files = read as File[]; }
  return Object.keys(out).length ? out : null;
}
/** What a page asked to copy: words, or its own link where it gave its frame's address; null where it may not. */
export const copiedOf = (text: unknown, link: string): string | null =>
  (typeof text !== 'string' || !text || text.length > WORDS_MAX ? null : /^https?:\S+$/.test(text) ? outward(text, link) ?? text : text);
