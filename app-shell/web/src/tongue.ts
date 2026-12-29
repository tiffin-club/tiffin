import { tongueOf, type Tongue } from '../../src/tongue/which.js';
import { readIn } from './inplace.js';

/*
 * A work in the tongue its viewer reads (CONTEXT.md Translation). The tongue is this device's own: the first it lists that
 * tiffin translates into, named in every page's address (inplace.ts playSrc). The server puts the words into the page. One
 * whose words are not all made yet says so ({tiffin:'tongue'}), and is told them as they come, while it plays on.
 */
export const tongueHere = (langs: readonly string[] = navigator.languages): Tongue | null => langs.map(tongueOf).find((t) => t !== null) ?? null;

/** Kept on this device while every work is to be played as its maker wrote it (More.tsx, Original language). */
const AS_WRITTEN = 'tiffin.as-written';
export const asWritten = (): boolean => localStorage.getItem(AS_WRITTEN) !== null;
/** The tongue works are asked for in: this device's, or none while they are played as written. */
export const tongueNow = (): Tongue | null => (asWritten() ? null : tongueHere());
/** Every work as its maker wrote it from now on, or in this device's tongue again. */
export function playAsWritten(on: boolean): void {
  if (on) localStorage.setItem(AS_WRITTEN, '1'); else localStorage.removeItem(AS_WRITTEN);
  readIn(tongueNow());
}

interface Named { id: string; title: string; written?: string; subtitle?: string; tongue?: true; cover?: string }
/** The works of a list as they stand, each named and pictured as it is in what was just read; one read twice, as it was named last, with the front either says. */
export function renamed<P extends Named>(list: readonly P[], read: readonly Named[]): P[] {
  const now = new Map<string, Named>();
  for (const p of read) { const cover = p.cover ?? now.get(p.id)?.cover; now.set(p.id, { ...p, ...(cover ? { cover } : {}) }); }
  return list.map((p) => {
    const to = now.get(p.id); if (!to) return p;
    const { written: _w, subtitle: _s, tongue: _t, ...rest } = p, { title, written, subtitle, tongue, cover } = to;
    return { ...rest, title, ...(written ? { written } : {}), ...(subtitle ? { subtitle } : {}), ...(tongue ? { tongue } : {}), ...(cover ? { cover } : {}) } as P;
  });
}

/** When a page that waits is asked for again, after it says so: a translation takes a minute or so to make. */
export const ASKS_MS = [4000, 8000, 12_000, 20_000, 30_000, 60_000, 120_000] as const;

/** Where a page's words are asked for, by the frame's own address: what the page says of itself is not heard. */
export function wordsPath(src: string): string | null {
  const u = new URL(src, 'https://app/'), id = /^\/play\/(pg_[a-z0-9]+)$/.exec(u.pathname)?.[1], hl = u.searchParams.get('hl'), k = u.searchParams.get('k');
  return id && hl ? `/api/pages/${id}/words?hl=${encodeURIComponent(hl)}${k ? `&k=${encodeURIComponent(k)}` : ''}` : null;
}

const come = new Set<(id: string) => void>();
/** Called with a work whose words have all come while it plays: it has a name in this device's tongue now, and an original to go back to. */
export const onWords = (f: (id: string) => void): (() => void) => { come.add(f); return () => { come.delete(f); }; };

async function tell(frame: HTMLIFrameElement, at: string): Promise<void> {
  let had = 0;
  for (const ms of ASKS_MS) {
    await new Promise((ok) => setTimeout(ok, ms));
    // Gone, or another page is in it.
    if (!frame.isConnected || wordsPath(frame.getAttribute('src') ?? '') !== at) return;
    const got = await fetch(at, { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() as Promise<{ words: Record<string, string>; wait: boolean }> : null)).catch(() => null);
    if (!got) continue;
    const n = Object.keys(got.words).length;
    if (n > had) { had = n; frame.contentWindow?.postMessage({ tiffin: 'tongue', words: got.words }, '*'); }
    if (!got.wait) { if (n) come.forEach((f) => f(/pg_[a-z0-9]+/.exec(at)![0])); return; }
  }
}

/** Hears the pages that wait, on every face; each frame is asked for once for what is in it. */
export function hearsWaiting(): void {
  const told = new WeakMap<HTMLIFrameElement, string>();
  addEventListener('message', (e: MessageEvent) => {
    const said = e.data as { tiffin?: unknown; lines?: unknown; tap?: unknown; anew?: unknown } | null;
    // One that tells its lines, or a tap, is heard by translator.ts; one that asks to be loaded anew, by what holds it.
    if (said?.tiffin !== 'tongue' || said.lines || said.tap || said.anew) return;
    const frame = [...document.querySelectorAll('iframe')].find((f) => f.contentWindow === e.source), at = frame && wordsPath(frame.getAttribute('src') ?? '');
    if (frame && at && told.get(frame) !== at) { told.set(frame, at); void tell(frame, at).finally(() => told.delete(frame)); }
  });
}
