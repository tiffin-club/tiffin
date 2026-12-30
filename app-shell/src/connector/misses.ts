import { placeOf } from '../page/place.js';
import { SAID, SENT_BACK } from './mcp/refusals.js';
import { unfinished, type Finish, type Note } from './uploads.js';

/*
 * Uploads that did not go up (table upload_misses): a page or a file refused, a put_url that took no file, an upload begun
 * and never finished. A row says when, whose, which app, which tool, why and how large. Why is one of tiffin's own codes,
 * read back from the words the app was answered with: those words can quote the page, so they are never kept, and neither
 * is anything the app sent. The app is answered whether or not its row could be written.
 */
export interface Env { DB?: D1Database; PLACE?: string }
interface Miss { person: string; /** The app by its id; its name is read from its registration. */ app?: string; tool: string; reason: string; size?: number | null; place?: string | null; upload?: string; at?: number }

export const MISSES_DAYS = 30;
/** The most rows one person's apps can add in a day: an app that repeats a call adds no more after that. */
export const MISSES_A_DAY = 200;
const DAY = 86_400_000, HOUR = 3_600_000;
const TOOLS = new Set(['publish_page', 'update_page', 'preview_page', 'start_page_upload', 'append_page_chunk']);

/** Keeps one. Nothing that goes wrong here reaches the caller. */
export async function keepMiss(env: Env, m: Miss, now = Date.now()): Promise<void> {
  try {
    await env.DB!.prepare(`INSERT OR IGNORE INTO upload_misses (at, person_id, app, tool, reason, size, place, upload)
      SELECT ?1, ?2, substr(COALESCE((SELECT name FROM apps WHERE id = ?3), ''), 1, 80), ?4, ?5, ?6, ?7, ?8
      WHERE (SELECT COUNT(*) FROM upload_misses WHERE person_id = ?2 AND at > ?9) < ?10`)
      .bind(m.at ?? now, m.person, m.app ?? '', m.tool, m.reason.slice(0, 80), m.size ?? null, m.place === undefined ? placeOf(env) : m.place, m.upload ?? null, now - DAY, MISSES_A_DAY).run();
  } catch { /* the answer matters more */ }
}

/** Refusals said in words of their own, not SAID's. */
const OTHERS: readonly (readonly [string, string])[] = [['Say what you changed', 'NO_CHANGE_NOTE'], ['keep is not valid', 'BAD_KEEP'], ['Unknown tool', 'UNKNOWN_TOOL']];

/** The code of a refusal, from the words it was said in; a page that failed its check adds the first fault's code. */
export function reasonOf(said: string): string {
  if (said.startsWith(SENT_BACK)) return 'SENT_BACK';
  const first = said.split('\n', 1)[0]!;
  const code = Object.entries(SAID).filter(([, s]) => said.startsWith(s)).sort((a, b) => b[1].length - a[1].length)[0]?.[0]
    ?? OTHERS.find(([s]) => said.startsWith(s))?.[1] ?? (/^[A-Z][A-Z0-9_]{2,39}$/.test(first) ? first : 'OTHER');
  const fault = code === 'CHECK_FAILED' || code === 'PREVIEW_REFUSED' ? /^(?:\d{1,2}\. )?([A-Z][A-Z0-9_]{2,39}) at /m.exec(said)?.[1] : undefined;
  return fault ? `${code}:${fault}` : code;
}

type Out = { result?: { content?: { text?: string }[]; isError?: boolean }; error?: unknown } | null;
const bytesOf = (v: unknown): number | null => (typeof v === 'string' ? new TextEncoder().encode(v).byteLength : null);

/** A tool call as it was answered (mcp.ts `told`): kept where it was an upload's and it did not go up. `out` undefined: it threw. */
export async function missed(env: Env, who: { person: string; app: string }, call: { name?: unknown; arguments?: Record<string, unknown> } | undefined, out: Out | undefined, scope?: string): Promise<void> {
  const tool = String(call?.name);
  if (!TOOLS.has(tool)) return;
  const said = out?.result?.content?.[0]?.text ?? '';
  if (out && !out.error && !out.result?.isError && !said.startsWith(SENT_BACK)) return;
  const reason = !out ? 'BROKE' : scope ? 'SCOPE' : out.error ? 'BAD_CALL' : reasonOf(said);
  await keepMiss(env, { ...who, tool, reason, size: bytesOf(call?.arguments?.html ?? call?.arguments?.chunk) });
}

/** A put_url's or a drop's own call (uploads.ts Finish), kept the same way when it does not go up. */
export const noting = (env: Env, finish: Finish): Finish => async (person, then) => {
  const keep = (reason: string): Promise<void> => keepMiss(env, { person, app: then.app, tool: then.tool, reason });
  const r = await finish(person, then).catch(async (e: unknown) => { await keep('BROKE'); throw e; });
  if (!r.ok) await keep(reasonOf(r.said));
  return r;
};

/** A file its put_url did not take (uploads.ts putUpload). */
export const noteOf = (env: Env): Note => (person, app, reason, size) => keepMiss(env, { person, app, tool: 'put_url', reason, size });

/**
 * The clock's tick: what is past its keeping goes, and an upload begun 23 hours ago and still waiting is kept as never
 * finished, in its last hour. `upload` is unique, so the next tick keeps it no second time.
 */
export async function missesTick(env: { DB: D1Database; R2?: R2Bucket }, now = Date.now()): Promise<number> {
  await env.DB.prepare('DELETE FROM upload_misses WHERE at < ?').bind(now - MISSES_DAYS * DAY).run();
  const left = env.R2 ? await unfinished(env.R2, now - 24 * HOUR, now - 23 * HOUR).catch((e: unknown) => {
    console.error(JSON.stringify({ level: 'warn', event: 'misses.unread', message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' }));
    return [];
  }) : [];
  for (const u of left) await keepMiss(env, { person: u.person, app: u.app, tool: 'start_page_upload', reason: u.size ? 'NOT_PUBLISHED' : 'NOTHING_SENT', size: u.size || null, place: null, upload: u.id, at: u.at }, now);
  return left.length;
}
