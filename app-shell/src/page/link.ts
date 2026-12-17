/*
 * A page's link is no longer its key (owner 12-17). A page in Mine plays for its owner, signed in; for anyone else only
 * through a link its owner shared, which carries a key signed for that page: /?p=<id>&k=<key>. The key holds the day it
 * ends (LINK_DAYS after it was given) and an HMAC-SHA256 of the page and that day, under a key derived with HKDF from the
 * Worker secret VAULT_SECRET. A page sent to the Lounge plays for anyone, and so do its takes, listed under it there. Without the secret, no key is given or opens.
 * The page's files (/play/<id>/assets/<name>) stay open by their names: a page plays with no origin and sends no cookie.
 */
export interface LinkEnv { VAULT_SECRET?: string }

export const LINK_DAYS = 30;
const DAY = 86_400_000;
const enc = new TextEncoder();
const b64url = (b: ArrayBuffer): string => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmacOf(env: LinkEnv): Promise<CryptoKey | null> {
  let raw: Uint8Array<ArrayBuffer>;
  try { raw = Uint8Array.from(atob((env.VAULT_SECRET ?? '').trim()), (c) => c.charCodeAt(0)); } catch { return null; }
  if (raw.length < 32) return null;
  const ikm = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('tiffin-page-link-v1'), info: enc.encode('page-link') }, ikm, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']);
}

/** The key a shared link carries: good until LINK_DAYS days on, the same all day (so a link copied twice is one link). Null without the secret. */
export async function linkKey(env: LinkEnv, id: string, now = Date.now()): Promise<string | null> {
  const h = await hmacOf(env);
  if (!h) return null;
  const until = (Math.floor(now / DAY) + LINK_DAYS) * DAY;
  return `${until.toString(36)}.${b64url(await crypto.subtle.sign('HMAC', h, enc.encode(`${id}.${until}`)))}`;
}

/** Whether a link's key opens this page now. */
export async function linkOpens(env: LinkEnv, id: string, key: string | null, now = Date.now()): Promise<boolean> {
  const m = key?.match(/^([0-9a-z]{1,12})\.([A-Za-z0-9_-]{43})$/);
  if (!m) return false;
  const until = parseInt(m[1]!, 36);
  if (!(until > now) || until > now + (LINK_DAYS + 1) * DAY) return false;
  const h = await hmacOf(env);
  if (!h) return false;
  const want = b64url(await crypto.subtle.sign('HMAC', h, enc.encode(`${id}.${until}`)));
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ m[2]!.charCodeAt(i);
  return diff === 0;
}

/** Who may see a page: anyone once it is in the Lounge; its owner; anyone holding a key its owner shared. */
export async function canSee(env: LinkEnv, row: { id: string; made_by: string; lounge_at: number | null }, viewer: string | null, key: string | null, now = Date.now()): Promise<boolean> {
  return row.lounge_at !== null || (viewer !== null && viewer === row.made_by) || linkOpens(env, row.id, key, now);
}
