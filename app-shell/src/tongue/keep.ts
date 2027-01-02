import { COVER_NAME, filesOf } from '../page/covers.js';
import { REPORTED_CHILD } from '../page/report.js';
import { withInitialData } from '../page/bundle.js';
import type { Given } from '../play/tongue.js';
import type { LookFile } from '../make/box.js';
import type { MeterEnv } from '../make/meter.js';
import { keysOf, linesOf, wordsIn } from './gather.js';
import { hear, LINE } from './hear.js';
import { filled, keyOf } from './key.js';
import { calls, ENGINE, NoAnswer, translate, unread, type Answer, type EngineEnv } from './translate.js';
import { isTongue, needs, speechOf, type Speech, type Tongue } from './which.js';

/*
 * The translations of a work (CONTEXT.md Translation). Its maker's own agent sends them (sent.ts), and they are given here to
 * whoever reads that tongue. tiffin makes some itself only where TRANSLATES is on; a work with none goes out as it was
 * written, for its viewer's own browser to translate, and what was made before is still given.
 *
 * Where they are made, it is beside the work, once, for everyone who opens it. A work in the Lounge, or opened
 * by its link, is put into a tongue the first time somebody opens it in that one, and into no other; one that is in its
 * owner's Mine alone, into none, and its words are read by nobody. The work's own files are never touched.
 *
 * `page_words` is a row a page and the truth of it: which version of the page and which engine its translations are of,
 * whether they are being made, the tongues it was opened in that are still to make (`asked`), and what there is in each. The queue's word says "do this page now" and the clock
 * reads the rows, so a word lost is only later. A changed page keeps the translations it had, string by string, and only
 * the strings that are new to it are asked for.
 */
export interface WordsEnv extends MeterEnv, EngineEnv { R2?: R2Bucket; WORDS?: Queue<WordsMsg | FrontMsg>; /** Work that goes on after the answer (src/app.ts). */ WAIT?: (p: Promise<unknown>) => void }
/** The queue's word: this page now, in the tongue it was opened in; with none, in those its row still waits for. */
export interface WordsMsg { readonly words: string; readonly to?: Tongue }
export const isWords = (m: unknown): m is WordsMsg => typeof m === 'object' && m !== null && typeof (m as WordsMsg).words === 'string';
/** The queue's word: this page's first screen, shot in this tongue (front.ts). */
export interface FrontMsg { readonly front: string; readonly to: Tongue }
export const isFront = (m: unknown): m is FrontMsg => typeof m === 'object' && m !== null && typeof (m as FrontMsg).front === 'string' && isTongue((m as FrontMsg).to);
/** Where translations are made: tiffin is told to, and has a key. Everywhere else nothing is asked for, and nothing else changes. */
export const wordsMade = (env: WordsEnv): boolean => Boolean(env.TRANSLATES === 'on' && (env.OPENROUTER_API_KEY || env.ANTHROPIC_API_KEY) && env.DB && env.R2);

/** Everything kept of a page's words, outside its own files: gone with the page (bundle.ts forgetFiles). */
export const wordsAt = (page: string): string => `tongues/${page}/`;
const gatheredAt = (page: string): string => wordsAt(page) + 'words.json';
export const tongueAt = (page: string, to: Tongue): string => `${wordsAt(page)}${to}.json`;
/** Its first screen in that tongue (front.ts), beside its words there. */
export const frontAt = (page: string, to: Tongue): string => `${wordsAt(page)}${to}.jpg`;

/** What a work says, read once a version. `heard`: it was played too. */
interface Gathered { version: number; engine: string; heard: boolean; speech: Speech; keys: string[]; nums: Record<string, string[]> }
/** One tongue of a work: each string by its key, '' where it stands as it is. `own`: those of them its maker sent (sent.ts), which no engine puts anew. */
export interface Dictionary { engine: string; words: Record<string, string>; own?: Record<string, string> }
/** What the row says there is in a tongue: how many strings, and the work's own name and line. `shot`: where its first screen is kept in it (front.ts), the way the words were laid over it then (LAID); 0 where there is none to keep; not said until it is known, and again once the words change. */
export interface Made { n: number; title?: string; subtitle?: string; shot?: number }
/** The way words are laid over a work (src/play/tongue.client.js), by number. Raised where a change of it shows on works' first screens: those shot before are shot again, each as the work is next opened in that tongue, and stand until then. */
export const LAID = 3;
/** Whether a work's first screen is still to be shot in a tongue it has words in. */
export const frontDue = (m: Made | undefined): m is Made => !!m?.n && (m.shot === undefined || (m.shot > 0 && m.shot < LAID));

/** How long one go holds its page, the waits before a page is tried again, and how often one is played that no box could play. */
export const HOLD_MS = 15 * 60_000, RETRY_MS = [60_000, 10 * 60_000, 3600_000, 6 * 3600_000, 24 * 3600_000] as const, PLAYS = 4;
/** The wait where the engine answers nobody: it is not the page's doing, and the clock takes the page up again. */
const NOBODY_MS = 10 * 60_000;
/** The most translations asked for in a day, by everyone together. */
export const CALLS_A_DAY = 1000;
/** The most pages one tick of the clock sends to the queue. */
export const DUE_PER_TICK = 200;
/** The text files of a work that are read, and how much of them. */
const TEXT = /\.(?:m?js|json)$/i, TEXT_BYTES = 3_000_000;
/** The letters an html says for its tongue to be told by them. */
const SAYS = 200;

export const VERSION = (id: string): string => `COALESCE((SELECT MAX(v.version) FROM page_versions v WHERE v.page_id = ${id}), 0)`;
const LOUNGE = 'COALESCE(p.lounge_at, (SELECT q.lounge_at FROM pages q WHERE q.id = p.take_of)) IS NOT NULL';
/** A page that plays. Put together when it is asked: report.ts may be read after this file. */
const up = (): string => `p.deleted_at IS NULL AND p.disabled_at IS NULL AND NOT EXISTS (${REPORTED_CHILD('p.id')})`;

const jsonOf = async <T>(r2: R2Bucket, at: string): Promise<T | null> => { const o = await r2.get(at); return o ? await o.json<T>() : null; };
const day = (now: number): string => new Date(now).toISOString().slice(0, 10);

type Page = { id: string; title: string; subtitle: string | null; lounge: number; link_gen: number; version: number };
type MadeBy = Partial<Record<Tongue, Made>>;
/** The day's translations are all asked for: the page waits for the next one. */
class DaySpent extends Error {}

/** What a page says in its files, read once a version; null where it has none. */
export async function filesWords(env: WordsEnv, page: Pick<Page, 'id' | 'title' | 'subtitle' | 'version'>): Promise<Gathered | null> {
  const r2 = env.R2!, kept = await jsonOf<Gathered>(r2, gatheredAt(page.id));
  if (kept?.version === page.version && kept.engine === ENGINE) return kept;
  const g = (await read(env, page))?.g ?? null;
  if (g) await r2.put(gatheredAt(page.id), JSON.stringify(g), { httpMetadata: { contentType: 'application/json' } });
  return g;
}

/** Reads what a page says in its files, and `play`s it for what only that shows: null where no box could. */
async function read(env: WordsEnv, page: Pick<Page, 'id' | 'title' | 'subtitle' | 'version'>): Promise<{ g: Gathered; play: () => Promise<Gathered | null> } | null> {
  const r2 = env.R2!, [html, data, files] = await Promise.all([r2.get(`pages/${page.id}/index.html`).then((o) => o?.text()), jsonOf<unknown>(r2, `pages/${page.id}/data.json`), filesOf(r2, page.id)]);
  if (!html) return null;
  const text: { name: string; text: string }[] = [];
  let room = TEXT_BYTES;
  for (const f of files as (LookFile & { size?: number; read: () => Promise<Uint8Array> })[]) if (TEXT.test(f.name) && (f.size ?? 0) <= room) { room -= f.size ?? 0; text.push({ name: f.name, text: new TextDecoder().decode(await f.read()) }); }
  const { shown, carried } = wordsIn({ html, data, files: text }), named = [page.title, page.subtitle ?? ''], lang = /<html\b[^>]*\slang\s*=\s*["']?([\w-]+)/i.exec(html)?.[1] ?? null;
  const of = (heard: string[] | null): Gathered => {
    const said = [...named, ...shown, ...linesOf(heard ?? [], [...named, ...shown, ...carried], LINE)];
    // A page that writes itself says little in its html: its scripts tell its tongue until it is played.
    return { version: page.version, engine: ENGINE, heard: heard !== null, speech: speechOf(heard || said.join('').length > SAYS ? said : [...said, ...carried], lang), ...keysOf(said, carried) };
  };
  return { g: of(null), play: async () => { const heard = await hear(env, withInitialData(html, data), files); return heard && of(heard); } };
}

/** Takes from the day's translations, all that one go will ask for or nothing; less than none gives back. */
async function spend(db: D1Database, n: number, now: number): Promise<boolean> {
  const r = await db.prepare("INSERT INTO spend (key, day, n) VALUES ('words', ?1, ?2) ON CONFLICT(key, day) DO UPDATE SET n = n + ?2 RETURNING n").bind(day(now), n).first<{ n: number }>();
  return (r?.n ?? 0) <= CALLS_A_DAY;
}

/** Counts by the day what an answer of the engine read and wrote, and the askings that were answered: a second one belongs to its first. */
const count = (db: D1Database, a: Answer, now: number, first = 1) => db.prepare("INSERT INTO spend (key, day, n) VALUES ('words:made', ?1, ?2), ('words:in', ?1, ?3), ('words:out', ?1, ?4) ON CONFLICT(key, day) DO UPDATE SET n = n + excluded.n").bind(day(now), first, a.in, a.out).run();

/** Longer than this is a line, not a name; and as many of them as go with one call. */
const NAME_LETTERS = 24, NAMES_KEPT = 40;
/** The names of a work that these strings may hold: its own, and each short string put before that one of them has in it. */
function namesIn(title: string, ask: readonly string[], words: Readonly<Record<string, string>>): Record<string, string> {
  const own = keyOf(title)?.key, all = ask.join('\n');
  return Object.fromEntries(Object.entries(words).filter(([k, w]) => w && (k === own || (k.length > 1 && k.length <= NAME_LETTERS && !k.includes('{') && all.includes(k)))).slice(0, NAMES_KEPT));
}

/** Whether a string in Latin letters is a piece of the work's name that its translated title still has: a logo set over two lines. */
function ofItsName(s: string, title: string, put: string): boolean {
  if (s === title || !/^[\p{Script=Latin}\p{P}\p{Zs}]+$/u.test(s)) return false;
  const words = (t: string): string => ` ${t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ')} `, piece = words(s);
  return words(title).includes(piece) && words(put).includes(piece);
}

/** Puts what is new of a page into one tongue, kept after every call, and says what there is of it. */
async function into(env: WordsEnv, page: Page, g: Gathered, to: Tongue, now: number, get: typeof fetch): Promise<Made> {
  const r2 = env.R2!, need = g.keys.filter((k) => needs(k, to, g.speech)), had = need.length ? await jsonOf<Dictionary>(r2, tongueAt(page.id, to)) : null;
  const words: Record<string, string> = {}, was = { ...(had?.engine === ENGINE ? had.words : {}), ...had?.own };
  for (const k of need) if (was[k] !== undefined) words[k] = was[k];
  // Until the work is played, what only playing it told before is kept too: it is most likely still said.
  const put = () => r2.put(tongueAt(page.id, to), JSON.stringify({ engine: ENGINE, words: { ...(g.heard ? had?.own : was), ...words }, ...(had?.own ? { own: had.own } : {}) } satisfies Dictionary), { httpMetadata: { contentType: 'application/json' } });
  const asks = calls(need.filter((k) => words[k] === undefined));
  if (asks.length && !await spend(env.DB!, asks.length, now)) throw new DaySpent('words: the day is spent');
  for (const [i, ask] of asks.entries()) try {
    const known = namesIn(page.title, ask, words), a = await translate(env, { title: page.title, to, words: ask, nums: g.nums, known }, get);
    await count(env.DB!, a, now);
    const left = ask.filter((k) => !a.said.has(k) || unread(k, a.said.get(k)!, to));
    // What did not come back, or came back unread, is asked for once more, without the numbers it was seen with: they may have been written where their places stand. What is still not there stands as it is.
    const b = left.length ? await translate(env, { title: page.title, to, words: left, known, again: true }, get) : null;
    if (b) await count(env.DB!, b, now, 0);
    for (const k of ask) { const one = a.said.get(k), two = b?.said.get(k); words[k] = two && (!one || !unread(k, two, to)) ? two : one ?? ''; }
    const own = keyOf(page.title)?.key ?? '';
    for (const k of ask) if (words[k] && ofItsName(k, own, words[own] || own)) words[k] = '';
    console.log(JSON.stringify({ event: 'words.translated', page: page.id, to, strings: ask.length, said: a.said.size + (b?.said.size ?? 0), calls: a.calls + (b?.calls ?? 0), tokens_in: a.in + (b?.in ?? 0), tokens_out: a.out + (b?.out ?? 0) }));
    await put();
  } catch (e) { if (e instanceof NoAnswer) await spend(env.DB!, i - asks.length, now); throw e; }
  if (had && !asks.length && g.heard && Object.keys(had.words).length !== need.length) await put();
  const named = (s: string | null): string | null => { const k = keyOf(s ?? ''), w = k && words[k.key]; return w ? filled(w, k.nums, to) : null; }, title = named(page.title), subtitle = named(page.subtitle);
  return { n: Object.values(words).filter(Boolean).length, ...(title ? { title } : {}), ...(subtitle ? { subtitle } : {}) };
}

/** The tongues a row was opened in, with one more. */
const tonguesIn = (asked: string, to?: Tongue): Tongue[] => [...new Set([...JSON.parse(asked) as unknown[], to])].filter(isTongue);

/** What one go came to: done, or nothing to do (no such page for others, or one already being made). */
export type Went = 'ready' | 'idle' | 'later';
/**
 * Makes a page's translations, one go at a time. Throws where a call failed, with what was made kept and the row waiting,
 * so that going again asks only for what is left; `later` where the engine answers nobody.
 */
export async function makeWords(env: WordsEnv, id: string, to?: Tongue, now = Date.now(), get: typeof fetch = fetch): Promise<Went> {
  if (!wordsMade(env)) return 'idle';
  const db = env.DB!, r2 = env.R2!;
  const page = await db.prepare(`SELECT p.id, p.title, p.subtitle, (${LOUNGE}) AS lounge, p.link_gen, ${VERSION('p.id')} AS version, w.version AS had, w.engine, w.state, w.made, w.asked
    FROM pages p LEFT JOIN page_words w ON w.page_id = p.id WHERE p.id = ? AND ${up()}`).bind(id).first<Page & { had: number | null; engine: string | null; state: string | null; made: string | null; asked: string | null }>();
  if (!page || !page.lounge && page.link_gen < 1) return 'idle';
  const still = tonguesIn(page.asked ?? '[]', to), fresh = page.state === 'ready' && page.had === page.version && page.engine === ENGINE ? JSON.parse(page.made!) as MadeBy : {};
  if (still.every((t) => fresh[t])) return 'idle';
  // Taken for this go alone. A new version or a new engine begins its goes again; a new version with nothing made of it, a new engine with what there was, which stands until it is made anew.
  const row = await db.prepare(`INSERT INTO page_words (page_id, version, engine, state, asked, made, goes, next_at, at) VALUES (?1, ?2, ?3, 'making', ?4, '{}', 1, ?5, ?6)
    ON CONFLICT(page_id) DO UPDATE SET state = 'making', asked = (SELECT json_group_array(value) FROM (SELECT value FROM json_each(page_words.asked) UNION SELECT value FROM json_each(?4))), goes = CASE WHEN version = ?2 AND engine = ?3 THEN goes + 1 ELSE 1 END, made = CASE WHEN version = ?2 THEN made ELSE '{}' END, version = ?2, engine = ?3, next_at = ?5, at = ?6
      WHERE state != 'making' OR next_at <= ?6 RETURNING asked, made, goes`)
    .bind(id, page.version, ENGINE, JSON.stringify(to ? [to] : []), now + HOLD_MS, now).first<{ asked: string; made: string; goes: number }>();
  // Being made: the tongue is written down, and whoever makes it sees it at the end.
  if (!row) { if (to) await ask(db, id, to); return 'idle'; }
  const made = JSON.parse(row.made) as MadeBy;
  const want = tonguesIn(row.asked);
  /** Lets go of the page: ready, with what it was opened in meanwhile still to make, or to be taken up again at `next`; what was not the page's doing is no go of its. */
  const leave = (next: number | null, goes = row.goes) => db.prepare("UPDATE page_words SET state = ?2, made = ?3, next_at = ?4, goes = ?6, asked = (SELECT json_group_array(value) FROM json_each(page_words.asked) WHERE value NOT IN (SELECT value FROM json_each(?7))) WHERE page_id = ?1 AND at = ?5 RETURNING asked").bind(id, next === null ? 'ready' : 'waiting', JSON.stringify(made), next, now, next === null ? 0 : goes, JSON.stringify(next === null ? want : [])).first<{ asked: string }>();
  const again = now + RETRY_MS[Math.min(row.goes, RETRY_MS.length) - 1]!;
  try {
    const all = async (g: Gathered): Promise<void> => {
      const down = (await Promise.allSettled(want.map(async (t) => { made[t] = await into(env, page, g, t, now, get); }))).find((w): w is PromiseRejectedResult => w.status === 'rejected');
      if (down) throw down.reason;
    };
    const keep = async (g: Gathered): Promise<Gathered> => { await r2.put(gatheredAt(id), JSON.stringify(g), { httpMetadata: { contentType: 'application/json' } }); return g; };
    let g = await jsonOf<Gathered>(r2, gatheredAt(id));
    if (g?.version !== page.version || g.engine !== ENGINE || !g.heard) {
      const said = await read(env, page);
      // Nothing to read: it has no words.
      if (!said) { await leave(null); return 'idle'; }
      // Its files' words first, so that whoever waits for them has most of it while it is played.
      const playing = said.play();
      let down: unknown;
      g = await keep(said.g);
      try { await all(g); } catch (e) { down = e; }
      const heard = await playing;
      if (heard) g = await keep(heard);
      if (down) throw down;
    }
    await all(g);
    // Where no box played it, it is played another time.
    const unheard = !g.heard && Boolean(env.CSIDE) && row.goes < PLAYS;
    const last = await leave(unheard ? again : null);
    // Opened in another tongue meanwhile.
    const more = unheard ? undefined : tonguesIn(last?.asked ?? '[]')[0];
    if (more) await sendWords(env, id, more);
    console.log(JSON.stringify({ event: 'words.made', page: id, version: page.version, heard: g.heard, strings: g.keys.length, made: Object.fromEntries(Object.entries(made).map(([t, m]) => [t, m.n])), ms: Date.now() - now }));
    return unheard ? 'later' : 'ready';
  } catch (e) {
    if (e instanceof DaySpent) { await leave(Date.parse(day(now)) + 86_400_000, row.goes - 1); return 'later'; }
    if (e instanceof NoAnswer) { console.error(JSON.stringify({ level: 'warn', event: 'words.no_answer', page: id, message: e.message })); await leave(now + NOBODY_MS, row.goes - 1); return 'later'; }
    await leave(again); throw e;
  }
}

/** Writes down that a page was opened in a tongue. */
const ask = (db: D1Database, page: string, to: Tongue) => db.prepare("UPDATE page_words SET asked = json_insert(asked, '$[#]', ?2) WHERE page_id = ?1 AND NOT EXISTS (SELECT 1 FROM json_each(asked) WHERE value = ?2)").bind(page, to).run();

/** How a page's translations stand: whether they are of its version now, and what there is in each tongue. */
export interface WordsNow { now: number; engine: string; state: string; next_at: number | null; made: string; at: number }
/** The words kept of a page in a tongue. */
export const dictionaryOf = (r2: R2Bucket, page: string, to: Tongue): Promise<Dictionary | null> => jsonOf<Dictionary>(r2, tongueAt(page, to));
/** Whom a page is translated for: anyone in the Lounge, or by its link; not its maker in Mine, who holds its key there (feed.ts keyed) and sees it as they made it. */
export const readsIt = (p: { made_by: string; lounge_at: number | null; link_gen: number }, viewer: string | null, k: string | null): boolean =>
  viewer === p.made_by ? p.lounge_at !== null && k === null : p.lounge_at !== null || p.link_gen > 0;
/**
 * What a play is given of a page's translation; null where there is nothing to give, and the page plays as it was sent.
 * One that is not made yet, or is of an earlier version, is asked for where they are made, and what there is of it is given.
 * Where none are made, a page changed since plays as it was sent unless most of its lines still have words (sent.ts follow): a few
 * that match would stay mixed with the rest, and a viewer's own browser translates a page in one tongue best. `here`: theirs does it (web/src/translator.ts),
 * and a page with no translation kept is given the script that tells its lines.
 */
export async function wordsFor(env: WordsEnv, page: { id: string; made_by: string; lounge_at: number | null; link_gen: number; /** Where they were read already (src/page/playing.ts). */ words?: WordsNow | null }, viewer: string | null, k: string | null, to: Tongue | null, now = Date.now(), here = false, /** Asked for already. */ dictionary?: Promise<Dictionary | null> | null): Promise<Given | null> {
  if (!to || !env.DB || !env.R2 || !readsIt(page, viewer, k)) return null;
  const [row, kept] = await Promise.all([
    page.words !== undefined ? page.words : env.DB.prepare(`SELECT w.version = ${VERSION('w.page_id')} AS now, w.engine, w.state, w.next_at, w.made, w.at FROM page_words w WHERE w.page_id = ?1`).bind(page.id).first<WordsNow>(),
    dictionary ?? dictionaryOf(env.R2, page.id, to),
  ]);
  const has = row?.now ? (JSON.parse(row.made) as MadeBy)[to] : undefined, whole = Boolean(has), wait = wordsMade(env) && !(whole && row!.engine === ENGINE);
  if (wait && (!row || row.state === 'ready' || (row.next_at ?? 0) <= now)) { const sent = sendWords(env, page.id, to); if (env.WAIT) env.WAIT(sent); else await sent; }
  const words = whole || wait ? saidIn(kept) : {};
  // The first to open it in this tongue has its picture shot in it, for whoever comes next.
  if (!wait && frontDue(has)) { const asked = askFront(env, page.id, to, row!.at, now); if (env.WAIT) env.WAIT(asked); else await asked; }
  return wait || Object.keys(words).length ? { to, words, wait } : here ? { to, words: {}, wait: false, here: true } : null;
}

/** The strings of a tongue that are put over the work's own. */
export const saidIn = (d: Dictionary | null): Record<string, string> => Object.fromEntries(Object.entries(d?.words ?? {}).filter(([, w]) => w));

/** For how long nobody asks again for a picture that was asked for: the queue tries it again by itself meanwhile. */
export const FRONT_ASKED_MS = 10 * 60_000;
/** Asks for a page's first screen in a tongue (front.ts): once for the words it has there (`at`, page_words.at), however many open it meanwhile. */
export async function askFront(env: WordsEnv, page: string, to: Tongue, at: number, now = Date.now()): Promise<void> {
  if (!env.DB || !env.WORDS || !env.CSIDE) return;
  try {
    const first = await env.DB.prepare("INSERT INTO held (key, value, expires_at) VALUES (?1, '1', ?2) ON CONFLICT(key) DO UPDATE SET expires_at = ?2 WHERE held.expires_at < ?3 RETURNING key").bind(`front:${page}:${to}:${at}`, now + FRONT_ASKED_MS, now).first();
    if (first) await env.WORDS.send({ front: page, to });
  } catch (e) { console.error(JSON.stringify({ level: 'warn', event: 'front.send_down', page, message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' })); }
}

/** The Lounge's works that have words kept in this tongue. */
export async function keptIn(db: D1Database, to: Tongue): Promise<Set<string>> {
  return new Set((await db.prepare(`SELECT w.page_id AS id FROM page_words w JOIN pages p ON p.id = w.page_id WHERE p.lounge_at IS NOT NULL AND json_extract(w.made, ?) > 0 AND w.version = ${VERSION('w.page_id')}`).bind(`$."${to}".n`).all<{ id: string }>()).results.map((r) => r.id));
}

/** What there is of these works in a tongue, by id; nothing for one whose words are of an earlier version. */
export async function madeIn(db: D1Database, ids: readonly string[], to: Tongue): Promise<Map<string, Made>> {
  const parts = Array.from({ length: Math.ceil(ids.length / 90) }, (_, i) => ids.slice(i * 90, i * 90 + 90));
  const rows = (await Promise.all(parts.map(async (part) => (await db.prepare(`SELECT w.page_id AS id, json_extract(w.made, ?) AS made FROM page_words w WHERE w.page_id IN (${part.map(() => '?').join(',')}) AND w.version = ${VERSION('w.page_id')}`).bind(`$."${to}"`, ...part).all<{ id: string; made: string | null }>()).results))).flat();
  return new Map(rows.flatMap((r) => { const m = r.made ? JSON.parse(r.made) as Made : null; return m?.n ? [[r.id, m] as const] : []; }));
}
/** The address of tiffin's own shot of a page (covers.ts) with this tongue asked for; a picture its maker chose is one for all. */
const coverIn = (cover: string, to: Tongue): string => (cover.endsWith('/' + COVER_NAME) ? `${cover}?hl=${to}` : cover);
/** Works' names and their one lines as this tongue has them, each with its own name beside it (`written`), whether any words of the work are in it (`tongue`), and its picture where that is kept in it: what the app tells the work, and what is found by. One held by its key is its maker's, as they made it. */
export async function inTongue<P extends { id: string; title: string; subtitle?: string; key?: string; written?: string; tongue?: true; cover?: string }>(db: D1Database, pages: readonly P[], to: Tongue | null): Promise<P[]> {
  if (!to) return [...pages];
  const made = await madeIn(db, pages.filter((p) => !p.key).map((p) => p.id), to);
  return pages.map((p) => { const n = made.get(p.id); return n ? { ...p, tongue: true as const, ...(n.title ? { title: n.title, written: p.title } : {}), ...(n.subtitle ? { subtitle: n.subtitle } : {}), ...(n.shot && p.cover ? { cover: coverIn(p.cover, to) } : {}) } : p; });
}

/** Sends the queue's word, where there is a queue; whoever opens the page next asks again. */
export const sendWords = (env: WordsEnv, page: string, to?: Tongue): Promise<void> =>
  Promise.resolve().then(() => (wordsMade(env) ? env.WORDS?.send({ words: page, ...(to ? { to } : {}) }) : undefined)).then(() => undefined, (e: unknown) => console.error(JSON.stringify({ level: 'warn', event: 'words.send_down', page, message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' })));

/** The pages opened in a tongue that is still to make, whose wait is over or whose go died, sent to the queue again. One nobody has opened is not here. */
export async function wordsDue(env: WordsEnv, now = Date.now()): Promise<string[]> {
  if (!wordsMade(env) || !env.WORDS) return [];
  const rows = (await env.DB!.prepare(`SELECT p.id FROM page_words w JOIN pages p ON p.id = w.page_id
    WHERE w.state IN ('making', 'waiting') AND w.next_at <= ?1 AND w.asked != '[]' AND (p.link_gen > 0 OR ${LOUNGE}) AND ${up()}
    ORDER BY w.next_at LIMIT ?2`).bind(now, DUE_PER_TICK).all<{ id: string }>()).results;
  for (const r of rows) await sendWords(env, r.id);
  return rows.map((r) => r.id);
}
