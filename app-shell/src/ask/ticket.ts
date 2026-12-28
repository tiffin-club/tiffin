import type { LinkEnv } from '../page/link.js';
import { same } from '../safety/same.js';

/*
 * A work's proposal, proved (src/ask/proposed.ts): what a page proposes with tiffin.ask() is the work's own words, and the
 * sheet the person presses Send on is the app's. The app marks an ask `proposed` only with a ticket this server put in
 * that page as it was served (src/page/bundle.ts playable, src/play/bridge.ts): signed for the page and the viewer it was
 * served to (anyone signed out who saw it, where it was a shared link or in the Lounge), for the day it was served in.
 * Without one the words are the person's own, whatever the body calls them (a bare `proposed: true` is no proof).
 * The ticket is the same all day, so a page is served the same bytes however often it is read; it sits in the page's
 * html, which the page itself reads: a page is sandboxed with no origin and reaches no address of tiffin's
 * (src/play/serve.ts), and a ticket opens only a proposal for its own page. A flood of asks is held to the minute's
 * limits (src/ask/asks.ts).
 */
const DAY = 86_400_000, enc = new TextEncoder();
/** How long a page a person was served may still have its words sent as the work's: to the end of its UTC day. */
export const TICKET_DAYS = 1;
const b64url = (b: ArrayBuffer): string => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hex = (b: ArrayBuffer): string => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function hmacOf(env: LinkEnv): Promise<CryptoKey | null> {
  let raw: Uint8Array<ArrayBuffer>;
  try { raw = Uint8Array.from(atob((env.VAULT_SECRET ?? '').trim()), (c) => c.charCodeAt(0)); } catch { return null; }
  if (raw.length < 32) return null;
  const ikm = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('tiffin-ask-ticket-v1'), info: enc.encode('ask-ticket') }, ikm, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']);
}
const sigOf = async (h: CryptoKey, text: string): Promise<ArrayBuffer> => crypto.subtle.sign('HMAC', h, enc.encode(text));

/** The ticket a page served to this viewer carries: `<until>.<jti>.<sig>`, the same all its UTC day. Null where no secret signs one. */
export async function askTicket(env: LinkEnv, page: string, person: string | null, now = Date.now()): Promise<string | null> {
  const h = await hmacOf(env);
  if (!h) return null;
  const who = person ?? '', until = (Math.floor(now / DAY) * DAY + TICKET_DAYS * DAY).toString(36);
  const jti = hex(await sigOf(h, `ask-ticket-id\n${page}\n${who}\n${until}`)).slice(0, 16);
  return `${until}.${jti}.${b64url(await sigOf(h, `ask-ticket\n${page}\n${who}\n${until}\n${jti}`))}`;
}

/** Whether this ticket is one this server signed for this page and person (or a signed-out viewer of it) on this ticket's day and it has not run out. */
export async function ticketFits(env: LinkEnv, person: string, page: string, ticket: unknown, now = Date.now()): Promise<boolean> {
  const m = typeof ticket === 'string' ? /^([0-9a-z]{1,10})\.([0-9a-f]{16})\.([A-Za-z0-9_-]{43})$/.exec(ticket) : null;
  if (!m) return false;
  const [, until, jti, sig] = m as unknown as [string, string, string, string], end = parseInt(until, 36);
  if (!(end > now) || end > now + (TICKET_DAYS + 1) * DAY) return false;
  const h = await hmacOf(env);
  if (!h) return false;
  for (const who of [person, '']) {
    const mine = await sigOf(h, `ask-ticket-id\n${page}\n${who}\n${until}`);
    if (hex(mine).slice(0, 16) !== jti) continue;
    if (same(sig, b64url(await sigOf(h, `ask-ticket\n${page}\n${who}\n${until}\n${jti}`)))) return true;
  }
  return false;
}
