/*
 * A page's link is no longer its key (owner 12-17). A page in Mine plays for its owner, signed in; for anyone else only
 * through a link its owner shared, which carries a key signed for that page: /?p=<id>&k=<key>. The key is `g<n>.<sig>`:
 * the link's number n (pages.link_gen) and an HMAC-SHA256 of the page and n, under a key derived with HKDF from the
 * Worker secret VAULT_SECRET. It never ends by itself (the upload pivot, D4: a link lives until its owner stops it):
 * Stop link makes n negative and nothing opens; New link counts n on, so the old link stays shut and a new one opens.
 * A key of before (`<until>.<sig>`, LINK_DAYS long) still opens until its day, while the page is on its first link.
 * A page sent to the Lounge plays for anyone, and so do its takes, listed under it there. Without the secret, no key is given or opens.
 * The page's files follow the page (owner 12-21, red-team review): a Lounge page's files are open to anyone by their names;
 * any other page's open only to its owner (the app's own cookie), to a holder of its live link's key (?k=, or a Received
 * copy saved by that link), or by the files key the page itself plays under. A page plays with no origin and sends no
 * cookie, so its html is given <base href="/play/<id>/~<files key>/">: the key is signed for the page and its link number,
 * so Stop link and New link shut the files of the old link with the page. Without the secret, a twin's files stay open as
 * before; production's private pages' files are shut, and /api/health says SECRET_MISSING (review 12-21, S3).
 * The base ends in a stamp of the page's files, ~v<10 hex>/ (owner 12-22: a file replaced under its own name stayed the old
 * one in a browser that had kept it): another file, another address. The stamp opens nothing; the route takes it off.
 */
import { isProduction } from '../gate.js';
import { same } from '../safety/same.js';
import { filesStamp } from './versions.js';

export interface LinkEnv { VAULT_SECRET?: string; APP_ORIGIN?: string; DB?: D1Database }

/** How long a key of before (`<until>.<sig>`) was given for; no key is given so any more. */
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

/** The key a shared link carries: the page's link number n, the same every time (so a link copied twice is one link). Null without the secret, or once the link is stopped. */
export async function linkKey(env: LinkEnv, id: string, gen = 1): Promise<string | null> {
  const h = gen >= 1 ? await hmacOf(env) : null;
  if (!h) return null;
  return `g${gen.toString(36)}.${b64url(await crypto.subtle.sign('HMAC', h, enc.encode(`${id}.g${gen}`)))}`;
}

/** Whether a link's key opens this page now: its live link's key, or a key of before on its first link, until that key's day. */
export async function linkOpens(env: LinkEnv, page: { id: string; link_gen: number }, key: string | null, now = Date.now()): Promise<boolean> {
  const g = key?.match(/^g([0-9a-z]{1,6})\.([A-Za-z0-9_-]{43})$/);
  if (g) return parseInt(g[1]!, 36) === page.link_gen && page.link_gen >= 1 && same(g[2]!, (await linkKey(env, page.id, page.link_gen))?.slice(g[1]!.length + 2) ?? '');
  const m = key?.match(/^([0-9a-z]{1,12})\.([A-Za-z0-9_-]{43})$/);
  if (!m || page.link_gen !== 1) return false;
  const until = parseInt(m[1]!, 36);
  if (!(until > now) || until > now + (LINK_DAYS + 1) * DAY) return false;
  const h = await hmacOf(env);
  if (!h) return false;
  return same(m[2]!, b64url(await crypto.subtle.sign('HMAC', h, enc.encode(`${page.id}.${until}`))));
}

/** Its maker showed it to this person, the maker of the work it was made from (src/ask/asks.ts): theirs to play, and to answer, until it is taken back or put away. */
export const shownTo = async (db: D1Database, page: string, person: string | null): Promise<boolean> =>
  Boolean(person) && Boolean(await db.prepare('SELECT 1 FROM asks WHERE shown_to = ? AND made_id = ? AND shown_at IS NOT NULL AND put_at IS NULL LIMIT 1').bind(person, page).first());

/** Who may see a page: anyone once it is in the Lounge; its owner; anyone holding the key of the link its owner has not stopped; the one it was shown to. */
export async function canSee(env: LinkEnv, row: { id: string; made_by: string; lounge_at: number | null; link_gen: number }, viewer: string | null, key: string | null, now = Date.now()): Promise<boolean> {
  return row.lounge_at !== null || (viewer !== null && viewer === row.made_by) || await linkOpens(env, row, key, now) || Boolean(env.DB && viewer && await shownTo(env.DB, row.id, viewer));
}

/**
 * Whether a page plays for this person, so that what they do on it may be kept (a mark, a seen, an action): anyone canSee
 * lets in, and someone who saved it by its live link (kept_pages at the link's number), who holds no key any more.
 */
export async function playsFor(env: LinkEnv & { DB: D1Database }, row: { id: string; made_by: string; lounge_at: number | null; link_gen: number }, viewer: string | null, key: string | null): Promise<boolean> {
  if (await canSee(env, row, viewer, key)) return true;
  return viewer !== null && row.link_gen > 0 && !!(await env.DB.prepare('SELECT 1 FROM kept_pages WHERE person_id = ? AND page_id = ? AND gen = ?').bind(viewer, row.id, row.link_gen).first());
}

/** The key a page's files are asked for by while it plays: the page and its link number, signed. Null without the secret. */
export async function filesKey(env: LinkEnv, id: string, gen: number): Promise<string | null> {
  const h = await hmacOf(env);
  return h ? b64url(await crypto.subtle.sign('HMAC', h, enc.encode(`${id}.files.${gen}`))).slice(0, 22) : null;
}

/** Whether a files key opens this page's files now. */
export async function filesOpen(env: LinkEnv, page: { id: string; link_gen: number }, key: string): Promise<boolean> {
  const want = await filesKey(env, page.id, page.link_gen);
  return want !== null && same(key, want);
}

/** The key a page's html is asked for whole by (source.ts): given to its maker's agent alone, as the files key is in the html of whoever plays the page. Gone with the page's link number. */
export async function sourceKey(env: LinkEnv, page: { id: string; link_gen: number }): Promise<string | null> {
  const h = await hmacOf(env);
  return h ? b64url(await crypto.subtle.sign('HMAC', h, enc.encode(`${page.id}.source.${page.link_gen}`))).slice(0, 22) : null;
}

/** The key a picture of one version is asked for by, in a view that sends no cookie (src/connector/play.ts): it opens that picture alone, and goes with the page's link number as its files do. */
export async function pictureKey(env: LinkEnv, page: { id: string; link_gen: number }, version: number): Promise<string | null> {
  const h = await hmacOf(env);
  return h ? b64url(await crypto.subtle.sign('HMAC', h, enc.encode(`${page.id}.picture.${version}.${page.link_gen}`))).slice(0, 22) : null;
}

/** The key an earlier version's own files are asked for by while its maker plays it beside the one now: that version's alone, and gone with the page's link number. */
export async function wasKey(env: LinkEnv, page: { id: string; link_gen: number }, version: number): Promise<string | null> {
  const h = await hmacOf(env);
  return h ? b64url(await crypto.subtle.sign('HMAC', h, enc.encode(`${page.id}.was.${version}.${page.link_gen}`))).slice(0, 22) : null;
}

/** Production with no secret it can use: nothing private may open by a name alone (S3). */
export const secretMissing = async (env: LinkEnv): Promise<boolean> => isProduction(env) && !(await hmacOf(env));

/** Whether a page's files open to anyone by their names: a Lounge page's; without the secret, a twin's as before, never production's. */
export async function filesOpenToAll(env: LinkEnv, page: { id: string; link_gen: number; lounge_at: number | null }): Promise<boolean> {
  if (page.lounge_at !== null) return true;
  return (await filesKey(env, page.id, page.link_gen)) === null && !isProduction(env);
}

/** Where a page asks for its files as it plays: under its files key unless it is in the Lounge (or without the secret), then under its files' stamp. */
export async function filesAt(env: LinkEnv & { DB: D1Database }, page: { id: string; link_gen: number; lounge_at: number | null; /** Where it was read already. */ stamp?: string | null }): Promise<string> {
  const k = page.lounge_at === null ? await filesKey(env, page.id, page.link_gen) : null;
  const stamp = page.stamp !== undefined ? page.stamp : await filesStamp(env.DB, page.id);
  return `/play/${page.id}/${k ? `~${k}/` : ''}${stamp ? `~v${stamp}/` : ''}`;
}

/** How long a press on tiffin's card in a chat is taken for, after the card was given the page. */
const PRESS_MS = 30 * 60_000;
const pressSig = async (env: LinkEnv, page: string, person: string, app: string, until: number): Promise<string | null> => {
  const h = await hmacOf(env);
  return h && b64url(await crypto.subtle.sign('HMAC', h, enc.encode(`${page}.press.${person}.${until}.${app}`)));
};
/**
 * What tiffin's card in a chat sends back with what a page's owner presses there (src/connector/foot.ts): their yes to a change, or
 * words to another of their AIs. A tool the card alone is to call is only asked to stay out of a model's reach, so this is what
 * tells a press from a call: it is given beside the page, where an app keeps what is for its view and not for its model.
 */
export async function pressKey(env: LinkEnv, page: string, person: string, app: string, now = Date.now()): Promise<string | null> {
  const until = now + PRESS_MS, sig = await pressSig(env, page, person, app, until);
  return sig && `${until.toString(36)}.${sig}`;
}
export async function pressed(env: LinkEnv, page: string, person: string, app: string, key: unknown, now = Date.now()): Promise<boolean> {
  const m = /^([0-9a-z]{1,12})\.([A-Za-z0-9_-]{43})$/.exec(typeof key === 'string' ? key : ''), until = m ? parseInt(m[1]!, 36) : 0;
  return until > now && until <= now + PRESS_MS && same(m![2]!, await pressSig(env, page, person, app, until) ?? '');
}
