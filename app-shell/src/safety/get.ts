import { privateHost } from './hosts.js';

/*
 * One door to an address somebody else named: a page's file, a store, an article (security audit 12-23). An address
 * checked as public may still lead anywhere, so each redirect is checked before it is followed; a server that stalls is
 * let go; and a body is read only as far as it may be kept, whatever length it says or leaves unsaid.
 * What is checked here is the name. A public name that resolves to a private, loopback or link-local address is refused by
 * the platform itself, at every fetch of a deployed Worker (530: developers.cloudflare.com/workers/runtime-apis/fetch,
 * "Outbound fetch() IP protections"), so there is no gap between a check of ours and the fetch.
 */
export type Get = (url: string, init?: RequestInit) => Promise<Response>;
const HOPS = 5;

/** An https address on the open web, with no name, password or port of its own in it (443 reads as none). One that moved to http is asked over https. */
export function publicAddress(raw: string, at?: string): URL | null {
  try {
    const u = new URL(raw, at);
    if (at && u.protocol === 'http:') u.protocol = 'https:';
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && !privateHost(u.hostname) ? u : null;
  } catch { return null; }
}

/**
 * The answer at `url` and where it landed, within `ms` for every step and its body together; null where it leads off the
 * open web, in a circle or to nowhere. Throws as fetch does. Each step is asked with 'manual': workerd refuses 'error'.
 */
export async function publicGet(get: Get, url: string, init: RequestInit, ms: number): Promise<{ res: Response; url: string } | null> {
  const signal = AbortSignal.timeout(ms);
  let at = publicAddress(url);
  for (let i = 0; at && i <= HOPS; i++) {
    const res = await get(at.href, { ...init, redirect: 'manual', signal });
    if (res.status < 300 || res.status >= 400) return { res, url: at.href };
    void res.body?.cancel().catch(() => undefined);
    const to = res.headers.get('location');
    at = to ? publicAddress(to, at.href) : null;
  }
  return null;
}

/** A body up to `max` bytes, `whole` where that was all of it; the rest is never read. `took` hears each piece, and false from it stops there. */
export async function readUpTo(r: { body: ReadableStream<Uint8Array> | null }, max: number, took: (n: number) => boolean = () => true): Promise<{ bytes: Uint8Array; whole: boolean }> {
  const parts: Uint8Array[] = [];
  let n = 0, whole = true;
  const reader = r.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    const room = max - n, part = value.length > room ? value.subarray(0, room) : value;
    parts.push(part); n += part.length;
    if (value.length > room || !took(part.length)) { whole = false; void reader.cancel().catch(() => undefined); break; }
  }
  const bytes = new Uint8Array(n);
  let at = 0;
  for (const p of parts) { bytes.set(p, at); at += p.length; }
  return { bytes, whole };
}
