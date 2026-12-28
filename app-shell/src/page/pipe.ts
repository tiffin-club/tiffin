import { align, tiffinFor } from '../track/align.js';
import { KEEP_BLOCK, LIVE_FLOOR, LIVE_MOST, MAX_SOURCES, PATH, PICK, addressOf, keepOfHtml, pipeInto, readSource, sourceOf, type Fetch, type Source } from '../track/sources.js';
import { trackKey } from '../track/track.js';
import { storedUpkeep, type Upkeep } from '../track/upkeep.js';
import { patchData, type PageEnv } from './bundle.js';
import { ANY_PLACE } from './place.js';

/*
 * A page's pipe, agreed by whoever may change the page (owner 2026-12-22): `keep`, as publish_page and update_page take it
 * or as the page's head declares it. It is judged before anything is written, so a keep that cannot be kept changes
 * nothing; a page has one pipe, and a new one takes the place of the last. The next read is the new one's: the live
 * answer is kept under the pipe's own fingerprint (live.ts).
 */
const NOTE = 'Kept by a pipe: tiffin copies the picked values of its API into the page, no model.';
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Why a keep cannot be agreed, in words its agent can act on, or null. */
function faultOf(k: Record<string, unknown>): string | null {
  if (!addressOf(k.url)) return 'url must be a public https address with no key, token or password in it';
  if (!Array.isArray(k.gives) || k.gives.length < 1 || k.gives.length > 3 || k.gives.some((g) => typeof g !== 'string' || !g.trim() || [...g.trim()].length > 60)) return 'gives must be one to three phrases of at most 60 characters';
  if (!Array.isArray(k.pick) || k.pick.length < 1 || k.pick.length > 10) return 'pick must be one to ten paths to read from the answer';
  const pick = k.pick as unknown[], bad = pick.find((p) => typeof p !== 'string' || !PICK.test(p));
  if (bad !== undefined) return `pick has ${JSON.stringify(bad).slice(0, 80)}, which is no dot path (features.0.properties.mag) and no path~marker~n`;
  if (!isObject(k.into) || !Object.keys(k.into).length || Object.keys(k.into).length > 10) return 'into must map one to ten paths of the page\'s data to picked paths';
  for (const [to, from] of Object.entries(k.into)) {
    if (!PATH.test(to)) return `into has ${JSON.stringify(to).slice(0, 80)}, which is no dot path in the page's data`;
    if (!pick.includes(from)) return `into takes ${JSON.stringify(from ?? null).slice(0, 80)}, which pick does not read`;
  }
  if (k.every !== undefined && (typeof k.every !== 'number' || !(k.every >= LIVE_FLOOR && k.every <= LIVE_MOST))) return `every must be ${LIVE_FLOOR} to ${LIVE_MOST} seconds, or left out for a page kept daily`;
  return null;
}

/** What an upload asks of its pipe: nothing, to let go of it, a source, or a keep that cannot be. The argument comes before the page's head. */
export type KeepAsked = null | { off: true } | { source: Source } | { why: string };
export function keepAsked(args: { keep?: unknown; html?: unknown }, page = 'pg_new'): KeepAsked {
  let k: unknown = args.keep ?? null;
  if (k === null && typeof args.html === 'string') {
    k = keepOfHtml(args.html);
    if (k === null && KEEP_BLOCK.test(args.html)) return { why: 'the tiffin-keep block in the page\'s head is not a JSON object' };
  }
  if (k === null) return null;
  if (!isObject(k)) return { why: 'it must be an object' };
  if (k.off === true) return { off: true };
  const why = faultOf(k);
  if (why) return { why };
  const source = sourceOf({ kind: 'api', url: k.url, gives: k.gives, pick: k.pick, into: k.into, page, every: k.every });
  return source ? { source } : { why: 'its url, gives, pick or into is not one tiffin reads' };
}

/** What a tiffin goes on reading beside this page's new pipe: an address is read for one page, the last to ask for it. */
const beside = (u: Upkeep | null, page: string, url: string): Source[] => (u?.sources ?? []).filter((s) => s.page !== page && s.url !== url);
export const FULL = `its tiffin is already kept from ${MAX_SOURCES} sources, the most one reads (SOURCE_LIMIT). Put this page in another tiffin, or let go of another page's pipe with keep {"off": true}`;

/** Whether the tiffin an upload goes into has room for its pipe, asked before the page is written: by its page, its tiffin's id or its subject. */
export async function hasRoom(db: D1Database, person: string, into: { page?: unknown; tiffin?: unknown; subject?: unknown }, place: string, source: Source, page = ''): Promise<boolean> {
  const by = typeof into.page === 'string' ? ['id = (SELECT track_id FROM pages WHERE id = ?)', into.page.trim()]
    : typeof into.tiffin === 'string' ? ['id = ?', into.tiffin.trim()] : typeof into.subject === 'string' ? ['key = ?', trackKey(place, into.subject)] : null;
  if (!by) return true;
  const row = await db.prepare(`SELECT upkeep FROM tracks WHERE ${by[0]} AND person_id = ?`).bind(by[1]!, person).first<{ upkeep: string | null }>();
  return beside(storedUpkeep(row?.upkeep ?? null), page, source.url).length < MAX_SOURCES;
}

export interface PipeSaid { url: string; host: string; every?: number; pick: string[]; into: Record<string, string> }
export type PipeResult =
  | { ok: true; source: PipeSaid; text: string; replaced?: { url: string; every?: number; page?: string } }
  | { ok: false; error: 'BAD_KEEP' | 'TIFFIN_NOT_FOUND' | 'SOURCE_LIMIT'; why: string };

/** A page's pipe as its tiffin now has it, or null. */
export async function pipeOf(db: D1Database, page: string): Promise<Source | null> {
  const row = await db.prepare('SELECT t.upkeep FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.id = ?').bind(page).first<{ upkeep: string | null }>();
  return storedUpkeep(row?.upkeep ?? null)?.sources.find((s) => s.page === page && s.into) ?? null;
}
export const saidOf = (s: Source): PipeSaid => ({ url: s.url, host: new URL(s.url).host, ...(s.every ? { every: s.every } : {}), pick: s.pick ?? [], into: s.into ?? {} });

/** Reads a page's pipe now and puts its values into the page; false where the API gave none, or the page would not take them. */
export async function fillFrom(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, person: string, page: string, s: Source, get: Fetch = fetch): Promise<boolean> {
  const read = await readSource(s, {}, get).catch(() => null);
  const next = read?.text ? pipeInto(JSON.parse((await (await env.R2.get(`pages/${page}/data.json`))?.text()) ?? 'null') as unknown, read.text, s.into!) : null;
  return next !== null && !('error' in (await patchData(env, person, page, next, 'pipe', null, Object.keys(s.into!)))[0]);
}

/** Agrees a pipe for a page: its tiffin reads the API on its cadence (or, with `every`, while it is watched), the picked values go into the page, no model. */
export async function setPipe(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, person: string, page: string, tiffin: string, title: string, keep: Record<string, unknown>, get: Fetch = fetch, by = 'person'): Promise<PipeResult> {
  const db = env.DB, asked = keepAsked({ keep }, page);
  if (!asked || !('source' in asked)) return { ok: false, error: 'BAD_KEEP', why: asked && 'why' in asked ? asked.why : 'it names no source' };
  const src = asked.source;
  const t = await tiffinFor(db, person, { id: tiffin }, ANY_PLACE);
  if ('error' in t) return { ok: false, error: 'TIFFIN_NOT_FOUND', why: 'its tiffin was not found' };
  const was = t.upkeep, stay = beside(was, page, src.url);
  if (stay.length >= MAX_SOURCES) return { ok: false, error: 'SOURCE_LIMIT', why: FULL };
  const old = was?.sources.find((s) => s.page === page && s.into) ?? was?.sources.find((s) => s.url === src.url && s.into);
  const upkeep = was ? { ...was, sources: [...stay, src] } : { grows: 'one', watch: [title.slice(0, 80)], note: NOTE, sources: [src] };
  const r = await align(db, person, { tiffin, upkeep, cadence: t.cadence ?? 'daily' }, ANY_PLACE);
  if ('error' in r) return { ok: false, error: 'BAD_KEEP', why: `${('why' in r && (r as { why?: string }).why) || r.error}` };
  // As the tiffin now has it, not as it was asked.
  const now = r.upkeep?.sources.find((s) => s.page === page && s.into) ?? src;
  // How it is kept (0064): a page someone already set a policy for keeps that policy.
  const at = Date.now();
  await db.prepare("INSERT INTO page_maintainers (page_id, place, mode, trigger, created_at, updated_at, updated_by) SELECT id, place, 'keep', 'manual', ?2, ?2, ?3 FROM pages WHERE id = ?1 ON CONFLICT (page_id) DO UPDATE SET last_error = CASE last_error WHEN 'NO_PIPE' THEN NULL ELSE last_error END").bind(page, at, by).run();
  // The first values land now, so the page opens on what the API says today and not on the data it was sent with.
  const filled = await fillFrom(env, person, page, now, get);
  const live = now.every ? ` Live: while someone watches it, tiffin reads the API every ${now.every} s, once for every viewer, and the page hears each value through tiffin.live(fn).` : '';
  const u = new URL(now.url), pace = (s: Source): string => (s.every ? `every ${s.every} s` : 'every 없음');
  const line = `keep: api ${u.host}${u.pathname} → ${Object.keys(now.into!).join(', ')}; ${now.every ? `every ${now.every} s (live)` : 'every 없음 (일일 keep)'} — ${!old ? 'new pipe' : old.page === page ? `replaced the earlier pipe (${pace(old)})` : `taken over from ${old.page} (${pace(old)}), which this API no longer moves`}`;
  return { ok: true, source: saidOf(now), ...(old ? { replaced: { url: old.url, ...(old.every ? { every: old.every } : {}), ...(old.page ? { page: old.page } : {}) } } : {}),
    text: `\nKept from its API daily, with no model: the picked values go straight into its data${filled ? ', and its data was filled from the API now' : ''}.${live}\n${line}` };
}

/** Lets go of a page's pipe: its data stays as it is, and moves no more. False where it had none. */
export async function dropPipe(db: D1Database, person: string, page: string, tiffin: string): Promise<boolean> {
  const t = await tiffinFor(db, person, { id: tiffin }, ANY_PLACE);
  if ('error' in t || !t.upkeep?.sources.some((s) => s.page === page && s.into)) return false;
  const sources = t.upkeep.sources.filter((s) => s.page !== page);
  // An upkeep that was this pipe alone goes with it, or the keeper would ask a model about a tiffin with nothing to read.
  if (!sources.length && t.upkeep.note === NOTE) await db.prepare('UPDATE tracks SET upkeep = NULL WHERE id = ?').bind(t.id).run();
  else await align(db, person, { tiffin: t.id, upkeep: { ...t.upkeep, sources } }, ANY_PLACE);
  await db.prepare("DELETE FROM page_maintainers WHERE page_id = ? AND mode = 'keep'").bind(page).run();
  return true;
}
