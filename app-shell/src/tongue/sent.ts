import { keyOf, filled, placed, rawOf } from './key.js';
import { MOST_STRINGS } from './gather.js';
import { askFront, filesWords, frontAt, tongueAt, VERSION, wordsAt, wordsMade, type Dictionary, type Made, type WordsEnv } from './keep.js';
import { ENGINE, kept } from './translate.js';
import { isTongue, needs, tongueOf, TONGUES, type Tongue } from './which.js';

/*
 * The translations a work's maker sends with it (CONTEXT.md Translation): their own agent writes them, and tiffin keeps them beside
 * the work and gives them to a play as any other words kept of it (keep.ts wordsFor), so one link opens in its viewer's tongue in
 * every browser. A line is known by its key (key.ts), so what was sent once holds for the work as it changes, line by line, and
 * comes back with an earlier version. A tongue is shown while it has words for most of what the work says: below that the work
 * plays as it was written, whole.
 */

/** By tongue, the work's own lines and what each is in it; null lets go of a tongue. */
export type Sent = Partial<Record<Tongue, Record<string, string> | null>>;
/** The most letters of one line and its translation, and of all that one call sends. */
const LINE_LETTERS = 4000, SENT_LETTERS = 600_000;
/** Of five lines, those a tongue may have no words for and still be shown. */
const LEFT_OF_FIVE = 1;

const plain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** What a call says of them, or null where it is not as asked. An app that holds an older list of tools sends an object as its JSON. */
export function sentOf(v: unknown): Sent | null {
  if (typeof v === 'string') try { v = JSON.parse(v); } catch { return null; }
  if (!plain(v) || JSON.stringify(v).length > SENT_LETTERS) return null;
  const out: Sent = {};
  for (const [tag, lines] of Object.entries(v)) {
    const to = tongueOf(tag);
    if (!to) return null;
    if (lines === null) { out[to] = null; continue; }
    if (!plain(lines) || Object.keys(lines).length > MOST_STRINGS || Object.entries(lines).some(([k, w]) => typeof w !== 'string' || k.length + w.length > LINE_LETTERS)) return null;
    out[to] = { ...out[to], ...lines as Record<string, string> };
  }
  return out;
}
/** Those of an earlier call with those of a later one over them. */
export const joined = (was: Sent | undefined, now: Sent): Sent => {
  const out: Sent = { ...was };
  for (const [t, lines] of Object.entries(now) as [Tongue, Sent[Tongue]][]) out[t] = lines && { ...out[t], ...lines };
  return out;
};
/** Everything they say, for the checks that read a work's words. */
export const saidIn = (s: Sent | undefined): string => Object.values(s ?? {}).flatMap((lines) => Object.values(lines ?? {})).join('\n');

const BREAK = /\s*(?:<br\s*\/?>|\\n|\n)\s*/gi;
/** The lines sent for one tongue, by key: '' where a line stands as it is. One that is no translation of its line (kept) is left out. */
function byKey(lines: Record<string, string>, to: Tongue): Map<string, string> {
  const out = new Map<string, string>();
  for (const [line, said] of Object.entries(lines).flatMap(([l, w]): [string, string][] => {
    // A line sent as its string is written, break and all, is each of its lines too.
    const [ls, ws] = [l, w].map((s) => s.split(BREAK)) as [string[], string[]];
    return ls.length > 1 && ls.length === ws.length ? [[l.replace(BREAK, ' '), w.replace(BREAK, ' ')], ...ls.map((x, i): [string, string] => [x, ws[i]!])] : [[l, w]];
  })) {
    const k = keyOf(line), w = said.normalize('NFC').replace(/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]+/gu, ' ').trim();
    if (!k) continue;
    // With a place for each of its numbers it holds for any other; where one is a word (July), for this line alone.
    const any = w ? placed(w, k, to) : '', of = any === null ? null : any && kept(k.key, any), alone = of === null ? kept(rawOf(k), w) : null;
    if (of !== null) out.set(k.key, of); else if (alone !== null) out.set(rawOf(k), alone);
  }
  return out;
}

interface Row { id: string; title: string; subtitle: string | null; version: number; had: number | null; state: string | null; made: string | null }
const pageOf = (env: WordsEnv, id: string): Promise<Row | null> => env.DB!.prepare(`SELECT p.id, p.title, p.subtitle, COALESCE((SELECT MAX(v.version) FROM page_versions v WHERE v.page_id = p.id), 0) AS version, w.version AS had, w.state, w.made
  FROM pages p LEFT JOIN page_words w ON w.page_id = p.id WHERE p.id = ? AND p.deleted_at IS NULL`).bind(id).first<Row>();
const dictionaryOf = async (env: WordsEnv, id: string, to: Tongue): Promise<Dictionary | null> => (await env.R2!.get(tongueAt(id, to)))?.json<Dictionary>() ?? null;
/** The tongues there are words of, shown or not. */
const tonguesOf = async (env: WordsEnv, id: string): Promise<Tongue[]> => (await env.R2!.list({ prefix: wordsAt(id) })).objects.map((o) => o.key.slice(wordsAt(id).length, -'.json'.length)).filter(isTongue);

type Says = NonNullable<Awaited<ReturnType<typeof filesWords>>>;
/** A line as it stands in the work, with the numbers it was seen with. */
const lineOf = (g: Says, key: string): string => rawOf({ key, nums: g.nums[key] ?? Array.from(key.matchAll(/\{\d+\}/g), () => '0') });
/** What a tongue has for a key of the work; undefined where it has nothing. */
function wordsOf(g: Says, words: Record<string, string>, key: string): string | undefined {
  const at = [key, lineOf(g, key)].find((k) => Object.hasOwn(words, k));
  return at === undefined ? undefined : words[at];
}
/** The lines of a work that a tongue is to have words for, and those it has none for. */
function standing(g: Says, words: Record<string, string>, to: Tongue): { need: string[]; left: string[]; shown: boolean } {
  const need = g.keys.filter((k) => needs(k, to, g.speech)), left = need.filter((k) => wordsOf(g, words, k) === undefined);
  return { need, left, shown: need.some((k) => wordsOf(g, words, k)) && left.length * 5 <= need.length * LEFT_OF_FIVE };
}

/**
 * Brings a page's translations to the version it is at, with those `sent` over them: called as a version is made, and as
 * translations come by themselves. A page that has none and is sent none is left alone.
 */
export async function follow(env: WordsEnv, id: string, sent: Sent = {}, now = Date.now()): Promise<void> {
  const asks = Object.keys(sent).length > 0, page = await pageOf(env, id), settled = page?.had === page?.version && page?.state === 'ready';
  if (!page || !env.R2 || (!asks && (page.had === null || settled || wordsMade(env)))) return;
  const g = await filesWords(env, page), before = JSON.parse(page.made ?? '{}') as Partial<Record<Tongue, Made>>, made = settled ? { ...before } : {};
  if (!g) return;
  for (const t of TONGUES) if (sent[t] === null) { delete made[t]; await env.R2.delete(tongueAt(id, t)); }
  const here = new Set([...await tonguesOf(env, id), ...TONGUES.filter((t) => sent[t])]);
  await Promise.all([...here].map(async (t) => {
    const had = await dictionaryOf(env, id, t), lines = sent[t] ? Object.fromEntries(byKey(sent[t], t)) : null;
    // Of a version it was made for, what was not sent anew stands as it was.
    if (!lines && made[t]) return;
    const words = { ...had?.words, ...lines };
    if (lines) await env.R2!.put(tongueAt(id, t), JSON.stringify({ engine: had?.engine ?? ENGINE, words, own: { ...had?.own, ...lines } } satisfies Dictionary), { httpMetadata: { contentType: 'application/json' } });
    const { need, shown } = standing(g, words, t);
    if (!shown) { delete made[t]; return; }
    const named = (s: string | null): string | null => { const k = keyOf(s ?? ''), w = k && (words[k.key] || words[rawOf(k)]); return w ? filled(w, k.nums, t) : null; }, title = named(page.title), subtitle = named(page.subtitle);
    made[t] = { n: need.filter((k) => wordsOf(g, words, k)).length, ...(title ? { title } : {}), ...(subtitle ? { subtitle } : {}) };
  }));
  await env.DB!.prepare(`INSERT INTO page_words (page_id, version, engine, state, asked, made, goes, next_at, at) VALUES (?1, ?2, ?3, 'ready', '[]', ?4, 0, NULL, ?5)
    ON CONFLICT(page_id) DO UPDATE SET version = ?2, engine = ?3, state = 'ready', made = ?4, next_at = NULL, at = ?5 WHERE page_words.version <= ?2`).bind(id, page.version, ENGINE, JSON.stringify(made), now).run();
  // Its picture in each tongue it was just sent, or had one in before it changed (front.ts); one with the words from before goes.
  const old = TONGUES.filter((t) => before[t]?.shot && made[t]?.shot === undefined).map((t) => frontAt(id, t));
  if (old.length) await env.R2.delete(old);
  await Promise.all(TONGUES.filter((t) => made[t]?.n && made[t]!.shot === undefined && (sent[t] || before[t]?.shot)).map((t) => askFront(env, id, t, now, now)));
}
/** The same after a version is made: the page is up, and words that could not follow it are no reason to say it is not. */
export const followed = (env: WordsEnv, id: string, sent?: Sent): Promise<void> =>
  follow(env, id, sent).catch((e: unknown) => console.error(JSON.stringify({ level: 'error', event: 'words.follow', page: id, message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' })));

/** How many works one tick brings along, and for how long it leaves one alone that would not come. */
const ALONG_A_TICK = 20, NOT_NOW_MS = 6 * 3_600_000;
/** Brings along the works whose translations were left behind: of an earlier version, or half made by an engine that is off now. The Lounge's come first. */
export async function followDue(env: WordsEnv, now = Date.now()): Promise<string[]> {
  if (!env.DB || !env.R2 || wordsMade(env)) return [];
  const { results } = await env.DB.prepare(`SELECT p.id FROM page_words w JOIN pages p ON p.id = w.page_id
    WHERE (w.state != 'ready' OR w.version != ${VERSION('p.id')}) AND (w.next_at IS NULL OR w.next_at <= ?1) AND p.deleted_at IS NULL
    ORDER BY p.lounge_at IS NULL, w.at LIMIT ?2`).bind(now, ALONG_A_TICK).all<{ id: string }>();
  for (const { id } of results) {
    await env.DB.prepare('UPDATE page_words SET next_at = ?2 WHERE page_id = ?1').bind(id, now + NOT_NOW_MS).run();
    await followed(env, id);
  }
  return results.map((r) => r.id);
}

/** One tongue of a work: its words by line, the lines it has none for, and whether a viewer is shown it. */
export interface Stands { words: Record<string, string>; left: string[]; shown: boolean }
/** What a work says, line by line, the tongue it is written in, and what there is of it in others. For its maker's own agent. */
export async function translationsOf(env: WordsEnv, id: string): Promise<{ written: Tongue; lines: string[]; tongues: Partial<Record<Tongue, Stands>> } | null> {
  const page = env.DB && env.R2 ? await pageOf(env, id) : null, g = page && await filesWords(env, page);
  if (!g) return null;
  const made = page.had === page.version ? JSON.parse(page.made!) as Partial<Record<Tongue, Made>> : {}, main = g.speech.main;
  const tongues = Object.fromEntries(await Promise.all((await tonguesOf(env, id)).map(async (t): Promise<[Tongue, Stands]> => {
    const all = (await dictionaryOf(env, id, t))?.words ?? {}, { need, left } = standing(g, all, t);
    return [t, { words: Object.fromEntries(need.flatMap((k) => { const w = wordsOf(g, all, k), line = lineOf(g, k); return w === undefined ? [] : [[line, w ? filled(w, keyOf(line)?.nums ?? [], t) : line]]; })), left: left.map((k) => lineOf(g, k)), shown: Boolean(made[t]) }];
  })));
  // The lines most readers of another tongue are without: a label in Latin letters beside Korean is read as it is.
  return { written: main, lines: g.keys.filter((k) => needs(k, main === 'en' ? 'ko' : 'en', g.speech)).map((k) => lineOf(g, k)), tongues };
}
