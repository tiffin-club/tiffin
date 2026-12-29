import { KINDS, personalIn, type Kind, type Work } from '../make/personal.js';
import { wishLounge, type ChecksEnv } from './checks.js';
import { originalOf } from './copy.js';
import { shuts } from './door.js';
import { namesOf } from './next.js';
import { houseShot } from './shots.js';

/*
 * The Lounge by itself (owner 2026-12-26; before it, D1 of 12-21 asked first). A new work an agent puts up goes to
 * the Lounge ten minutes after it is up, unless something in it is seen to be somebody's own: by the agent that made it, in
 * `personal`, or by tiffin's own reading of it (src/make/personal.ts). Either one that sees something leaves it in Mine. An agent
 * that says nothing has seen nothing: tiffin's reading decides alone. Its maker sees it on its way in the app and on the card in
 * the chat, and one press stops it.
 *
 * `goes`     on its way: into the Lounge at `due_at`, read once more just before.
 * `asks`     something of `kinds` was seen: it stays in Mine until its maker says.
 * `went`     it went by itself. A change that brings something of somebody's own into it takes it out again, to `asks`.
 * `stopped`  its maker stopped it, took it out, or said it stays. Nothing moves it again but their own press: held on its way, it keeps
 *            the time it was due at, and goes on with what it had left (`goesOn`), unless it has changed since.
 * `sent`     its maker sent it, by their own press or their yes. It is theirs, and nothing here reads it again.
 *
 * An agent that sends `lounge` false or `private` with no word of its maker's (`keep_in_mine`) leaves the work `stopped` too, and
 * `held` says that nobody asked for it (2026-12-27: that was every new work, and none ever went). The maker sends it by one press;
 * and the agent is asked back whether they said so, and where they did not, it says what is in the work and it goes (`resay`).
 *
 * On only where the place says so (LOUNGE_BY_ITSELF, wrangler.toml): staging. Anywhere else the Lounge is asked for, as before.
 */
export interface ByItselfEnv extends ChecksEnv { LOUNGE_BY_ITSELF?: string; PLACE?: string }
/** One work whose ten minutes are over. The row is the truth: a message lost is only later, at the clock's next tick. */
export interface GoMsg { readonly go: string }
export const isGo = (m: unknown): m is GoMsg => typeof m === 'object' && m !== null && typeof (m as GoMsg).go === 'string';

export const byItselfOn = (env: { LOUNGE_BY_ITSELF?: string; PLACE?: string }): boolean => env.LOUNGE_BY_ITSELF === 'on' && !env.PLACE;
/**
 * Where a page goes, as an agent is told it before it uploads: first as it is everywhere, then where works go to the Lounge
 * by themselves. An agent passes it on as a promise, so every text that says it takes its line from here (`whereSaid`).
 */
export const WHERE = {
  start: ['It goes into their Mine, listed nowhere else, and the answer gives its link:', 'It goes into their Mine, and ten minutes later into the Lounge by itself, where everyone in tiffin can see and play it, unless something in it is somebody\'s own (personal, on publish_page) or the person stops it: never say that nobody else sees it. The answer says which, and gives its link:'],
  publish: ['and it is not in the Lounge unless they say yes (lounge)', 'and it goes to the Lounge by itself after ten minutes where nothing in it is somebody\'s own (personal)'],
  handover: ['It arrives in their Mine, listed nowhere; the Lounge is a separate yes of theirs.', 'It arrives in their Mine, and goes to the Lounge by itself after ten minutes where nothing in it is somebody\'s own: look through it and say so with personal, in then too, and tell the person which it is.'],
  read: ['Mine and answers its link.', 'Mine and answers its link. Say in personal what in it is somebody\'s own: where there is nothing, it goes to the Lounge by itself after ten minutes, where everyone in tiffin can see and play it, and the answer says so for you to pass on. Keep it back, by keep_in_mine or private, only where the person said so in their own words, never on your own judgement.'],
} as const satisfies Record<string, readonly [string, string]>;
export const whereSaid = (env: { LOUNGE_BY_ITSELF?: string; PLACE?: string }, text: string): string => (byItselfOn(env) ? Object.values(WHERE).reduce((t, [as, here]) => t.replace(as, () => here), text) : text);

/** From when the work is up, so from when its maker can see it. */
export const WAIT_MS = 10 * 60_000;
/** How long one whose check has not passed is tried again, ten minutes at a time. */
const TRIES_MS = 24 * 3600_000;

type State = 'goes' | 'asks' | 'went' | 'stopped' | 'sent';
/** Kept out by its agent alone, with no word of its maker's. */
export type Held = 'agent' | 'private';
/** Where it stands, as its maker is told: ms until it goes, or what was seen in it. */
export interface Auto { state: State; left?: number; kinds?: Kind[] }
const kindsOf = (v: unknown): Kind[] => (Array.isArray(v) ? (Object.keys(KINDS) as Kind[]).filter((k) => v.includes(k)) : []);

/** What the agent says it saw: `[]`, looked and nothing; undefined, said nothing; null, said something that cannot be read, which may be a sight of anything. */
export const saidOf = (v: unknown): Kind[] | null | undefined => (v === undefined ? undefined : Array.isArray(v) && v.every((k) => typeof k === 'string' && k in KINDS) ? kindsOf(v) : null);

export async function autoOf(db: D1Database, id: string, now = Date.now()): Promise<Auto | null> {
  const r = await db.prepare('SELECT state, due_at, kinds FROM lounge_auto WHERE page_id = ?').bind(await originalOf(db, id)).first<{ state: State; due_at: number | null; kinds: string | null }>();
  return r && { state: r.state, ...(r.state === 'goes' ? { left: Math.max(0, (r.due_at ?? 0) - now) } : {}), ...(r.state === 'asks' ? { kinds: kindsOf(JSON.parse(r.kinds ?? '[]')) } : {}) };
}
const put = (db: D1Database, id: string, state: State, now: number, due: number | null = null, kinds: readonly Kind[] | null = null, held: Held | null = null): D1PreparedStatement =>
  db.prepare('INSERT INTO lounge_auto (page_id, state, due_at, kinds, at, held) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(page_id) DO UPDATE SET state = excluded.state, due_at = excluded.due_at, kinds = excluded.kinds, at = excluded.at, held = excluded.held')
    .bind(id, state, due, kinds && JSON.stringify(kinds), now, held);

export const onlyMe = async (db: D1Database, person: string): Promise<boolean> => (await db.prepare('SELECT only_me FROM people WHERE id = ?').bind(person).first<{ only_me: number }>())?.only_me === 1;
/** Their works stay in Mine from here on, or no longer do. Those on their way stop; those in the Lounge are not touched. */
export async function setOnlyMe(db: D1Database, person: string, on: boolean, now = Date.now()): Promise<void> {
  await db.batch([db.prepare('UPDATE people SET only_me = ? WHERE id = ?').bind(on ? 1 : 0, person),
    ...(on ? [db.prepare("UPDATE lounge_auto SET state = 'stopped', due_at = NULL, at = ? WHERE state = 'goes' AND page_id IN (SELECT id FROM pages WHERE made_by = ?)").bind(now, person)] : [])]);
}

/**
 * A new work, as it goes up. `asked`: its maker's yes, as the agent says it (`lounge`): true, sent now; false, it stays, `held` by the
 * agent unless its maker's own words for that came too (`kept`). Their yes covers what the agent told them is in it; what tiffin alone
 * saw is asked first.
 */
export function first(o: { said?: Kind[] | null | undefined; found: readonly Kind[]; asked?: boolean; kept?: boolean; onlyMe: boolean; before: boolean }): { sends: boolean; auto: 'goes' | 'asks' | 'stopped' | null; kinds: Kind[]; held?: Held } {
  const kinds = kindsOf([...(o.said ?? []), ...o.found]), unsaid = o.found.filter((k) => !o.said?.includes(k));
  if (o.onlyMe) return { sends: false, auto: null, kinds };
  if (o.kept) return { sends: false, auto: 'stopped', kinds };
  if (o.asked === true) return unsaid.length ? { sends: false, auto: 'asks', kinds } : { sends: true, auto: null, kinds };
  if (o.before) return { sends: false, auto: 'stopped', kinds };
  if (o.asked === false) return { sends: false, auto: 'stopped', kinds, held: 'agent' };
  if (o.said === null) return { sends: false, auto: null, kinds };
  return { sends: false, auto: kinds.length ? 'asks' : 'goes', kinds };
}
/** A work of the same name of theirs that they stopped or took out: put up anew, it does not go by itself either. */
export const stoppedBefore = async (db: D1Database, person: string, title: string): Promise<boolean> =>
  (await db.prepare("SELECT 1 FROM lounge_auto a JOIN pages p ON p.id = a.page_id WHERE p.made_by = ? AND a.state = 'stopped' AND a.held IS NULL AND lower(trim(p.title)) = lower(trim(?)) LIMIT 1").bind(person, title).first()) !== null;

export async function begin(env: ByItselfEnv, id: string, auto: 'goes' | 'asks' | 'stopped', kinds: readonly Kind[], now: number, held: Held | null = null): Promise<void> {
  await put(env.DB!, id, auto, now, auto === 'goes' ? now + WAIT_MS : null, auto === 'asks' ? kinds : null, held).run();
  if (auto === 'goes') await env.LOOKS?.send({ go: id }, { delaySeconds: WAIT_MS / 1000 }).catch(() => undefined);
}

/** A work made before its maker had an account (src/carried/visit.ts), as it becomes theirs: read as it stands with what its agent said is in it, and on its way as a new one of theirs. */
export async function joins(env: ByItselfEnv, id: string, person: string, said: readonly Kind[] = [], now = Date.now()): Promise<void> {
  if (await onlyMe(env.DB!, person)) return;
  const work = await workAt(env, id), kinds = work ? kindsOf([...said, ...personalIn(work)]) : kindsOf(['own']);
  await begin(env, id, kinds.length ? 'asks' : 'goes', kinds, now);
}

/** Stopped, taken out, or said to stay; before the page itself is taken out, so that one going at this moment sees it. */
export const stops = (db: D1Database, id: string, now = Date.now()): D1PreparedStatement =>
  db.prepare("UPDATE lounge_auto SET due_at = CASE WHEN state = 'goes' THEN due_at END, state = 'stopped', held = NULL, at = ? WHERE page_id = ?").bind(now, id);
/** Held on its way by its maker, and as it was then: what it had left (`left`, of the row `a` and the page `p`). */
export const RESTS = "a.state = 'stopped' AND a.held IS NULL AND a.due_at > a.at AND p.updated_at <= a.at";
/** Let go on by its maker's own press: with what it had left. Null where it is not held on its way. */
export async function goesOn(env: ByItselfEnv, id: string, now = Date.now()): Promise<number | null> {
  if (!byItselfOn(env)) return null;
  const r = await env.DB!.prepare(`UPDATE lounge_auto SET state = 'goes', due_at = ?2 + due_at - at, at = ?2 WHERE page_id = ?1 AND EXISTS (SELECT 1 FROM lounge_auto a JOIN pages p ON p.id = a.page_id JOIN people c ON c.id = p.made_by WHERE a.page_id = ?1 AND ${RESTS} AND p.deleted_at IS NULL AND p.disabled_at IS NULL AND p.link_gen > 0 AND c.only_me = 0) RETURNING due_at`).bind(id, now).first<{ due_at: number }>();
  if (!r) return null;
  const left = r.due_at - now;
  await env.LOOKS?.send({ go: id }, { delaySeconds: Math.ceil(left / 1000) }).catch(() => undefined);
  return left;
}
/** Sent by its maker's own press, or their yes. */
export const sends = (db: D1Database, id: string, now = Date.now()): D1PreparedStatement =>
  db.prepare("UPDATE lounge_auto SET state = 'sent', due_at = NULL, kinds = NULL, held = NULL, at = ? WHERE page_id = ?").bind(now, id);

const TEXT = /\.(?:m?js|jsx|tsx?|html?|json|geojson|csv|tsv|txt|md|xml|vtt|srt|ics|vcf)$/i;
/** The work as it stands in R2, for reading: its words, its data and its files, a file that holds words with what it holds. */
async function workAt(env: ByItselfEnv, id: string): Promise<Work | null> {
  const at = `pages/${id}/`, r2 = env.R2!, text = async (p: string): Promise<string | null> => (await (await r2.get(at + p))?.text()) ?? null;
  const [html, data, names, p] = await Promise.all([text('index.html'), text('data.json'), namesOf(r2, at + 'assets/'),
    env.DB!.prepare('SELECT p.title, p.subtitle, p.cover, t.provenance FROM pages p LEFT JOIN page_terms t ON t.page_id = p.id WHERE p.id = ?').bind(id).first<{ title: string; subtitle: string | null; cover: string | null; provenance: string | null }>()]);
  if (html === null || !p) return null;
  const files = await Promise.all(names.filter((f) => !houseShot(f.path)).map(async (f) => ({ name: f.path, ...(TEXT.test(f.path) ? { bytes: new Uint8Array((await (await r2.get(`${at}assets/${f.path}`))?.arrayBuffer()) ?? new ArrayBuffer(0)) } : {}) })));
  return { title: `${p.title}\n${p.subtitle ?? ''}`, html, data: data === null ? null : JSON.parse(data) as unknown, files, credit: creditIn(p.provenance) };
}
/** Said to be made for the work, with nobody else's in it. */
const MADE = /\bgenerat|\brendered|\bsynthesi[sz]|\bAI\b|\bdrawn\b|\bpainted\b|\bcomposed\b|생성|합성|렌더|그린|그렸|만든|만들/i;
/** Whose the pictures and sounds in a work are, as its upload says: their credit, or that they were made for it. */
export const creditOf = (p: { attribution?: string; disclosure?: string } | null | undefined): string | null => p?.attribution ?? (p?.disclosure && MADE.test(p.disclosure) ? p.disclosure : null);
const creditIn = (json: string | null): string | null => (json ? creditOf(JSON.parse(json) as Parameters<typeof creditOf>[0]) : null);

/**
 * What a change an app sends brings into a work that is somebody's own (2026-12-28): what its agent said in `personal`,
 * and what tiffin reads in the work as it will be that the work did not have in it before. Only what is new holds the
 * change for the person's word (src/page/confirm.ts): a work already about somebody's own days is not held again for
 * what it always had. A work that cannot be read is read as holding anything (`own`). Kinds only, never the words.
 */
export async function bringsOwn(env: ByItselfEnv, id: string, next: { title?: string; html?: string; data?: unknown; files?: readonly { name: string; bytes?: Uint8Array }[]; credit?: string | null }, /** What the agent that sends the change says is in it. */ said: readonly Kind[] = []): Promise<Kind[]> {
  const is = await workAt(env, id).catch(() => null);
  if (!is) return kindsOf([...said, 'own']);
  const had = personalIn(is), files = [...is.files.filter((f) => !next.files?.some((n) => n.name === f.name)), ...(next.files ?? [])];
  const now = personalIn({ title: next.title ?? is.title, html: next.html ?? is.html, data: next.data === undefined ? is.data : next.data, files, credit: next.credit ?? is.credit });
  return kindsOf([...said, ...now.filter((k) => !had.includes(k))]);
}

/**
 * Before a change lands: a work on its way, or that went by itself, is read as it will be. Something of somebody's own in it
 * takes it out first, and its maker is asked. One its maker sent is theirs, and is not read.
 */
export async function reread(env: ByItselfEnv, id: string, next: { title?: string; html?: string; data?: string | null; files?: readonly { name: string; bytes?: Uint8Array }[]; credit?: string | null }, /** What the agent that sends the change says is in it. */ said: readonly Kind[] = [], now = Date.now()): Promise<Kind[]> {
  const db = env.DB!, a = await db.prepare("SELECT 1 FROM lounge_auto WHERE page_id = ? AND state IN ('goes', 'went')").bind(id).first();
  if (!a) return [];
  const is = await workAt(env, id).catch(() => null);
  const files = [...(is?.files ?? []).filter((f) => !next.files?.some((n) => n.name === f.name)), ...(next.files ?? [])];
  const kinds = !is ? kindsOf(['own']) : kindsOf([...said, ...personalIn({ title: next.title ?? is.title, html: next.html ?? is.html, data: next.data == null ? is.data : JSON.parse(next.data) as unknown, files, credit: next.credit ?? is.credit })]);
  if (kinds.length) await asks(db, id, kinds, now);
  return kinds;
}
/**
 * What a day's data brings into a work that stands in the Lounge that is somebody's own: what its agent says, and what is read in it. One
 * that went by itself is read whole; one its maker sent themselves, or that was there before works were read, only for what it did not have
 * in it as it stands, a day they showed to everyone aside. A clock's own refill (`agent` false) is read where the work went by itself, as
 * every change of it is.
 */
export const DAY = { day: '1' };
export async function broughtBy(env: ByItselfEnv, id: string, data: string, said: readonly Kind[], agent: boolean): Promise<Kind[]> {
  const went = await env.DB!.prepare("SELECT 1 FROM lounge_auto WHERE page_id = ? AND state = 'went'").bind(id).first() !== null;
  if (!went && !agent) return [];
  const is = await workAt(env, id).catch(() => null);
  if (!is) return kindsOf(['own']);
  const day = !went && (await env.R2!.head(`pages/${id}/data.json`))?.customMetadata?.day === DAY.day, had = went ? [] : personalIn(day ? { ...is, data: null } : is);
  return kindsOf([...said, ...personalIn({ ...is, data: JSON.parse(data) as unknown }).filter((k) => !had.includes(k))]);
}
/** Out of the Lounge, or off its way there, and its maker is asked. */
export const asks = (db: D1Database, id: string, kinds: readonly Kind[], now = Date.now()): Promise<unknown> => db.batch([
  put(db, id, 'asks', now, null, kinds),
  db.prepare('UPDATE pages SET lounge_at = NULL WHERE id = ?').bind(id),
  db.prepare('UPDATE page_checks SET lounge = 0 WHERE page_id = ?').bind(id),
  shuts(db, id),
]);

/** How long after a work goes up its agent may still say what is in it. */
const RESAY_MS = 24 * 3600_000;
/**
 * What is in a work, said after it went up and alone: one its agent held with no word of its maker's, or one kept back only for a picture
 * or a sound whose source was not said, with that (`credit`). It is read as a new one is, and goes in ten minutes or is asked about.
 * Any other stands as it does: what its maker stopped, a private one, and one with something else in it are theirs alone to send.
 */
export async function resay(env: ByItselfEnv, id: string, said: readonly Kind[], credit: { attribution?: string; disclosure?: string } | null, now = Date.now()): Promise<{ auto: 'goes' | 'asks'; kinds: Kind[]; credited: boolean } | null> {
  const db = env.DB!, a = await db.prepare('SELECT a.state, a.kinds, a.held, p.made_at, p.link_gen, p.made_by, t.provenance FROM lounge_auto a JOIN pages p ON p.id = a.page_id LEFT JOIN page_terms t ON t.page_id = p.id WHERE a.page_id = ? AND p.deleted_at IS NULL AND p.disabled_at IS NULL')
    .bind(id).first<{ state: State; kinds: string | null; held: Held | null; made_at: number; link_gen: number; made_by: string; provenance: string | null }>();
  // Seen after it was sent up: it waits, as where it had been said at once.
  if (a && said.length && (a.state === 'goes' || a.state === 'went')) { await asks(db, id, said, now); return { auto: 'asks', kinds: [...said], credited: false }; }
  if (!a || a.link_gen < 1 || now - a.made_at > RESAY_MS || await onlyMe(db, a.made_by)) return null;
  // What was credited once is not said anew this way.
  const had = creditIn(a.provenance), credited = !had && creditOf(credit) !== null;
  if (!(a.state === 'stopped' && a.held === 'agent') && !(a.state === 'asks' && a.kinds === '["picture"]' && credited)) return null;
  const work = await workAt(env, id), kinds = work ? kindsOf([...said, ...personalIn({ ...work, credit: had ?? creditOf(credit) })]) : kindsOf(['own']);
  if (credited) await db.prepare('INSERT INTO page_terms (page_id, at, provenance) VALUES (?, ?, ?) ON CONFLICT (page_id) DO UPDATE SET at = excluded.at, provenance = excluded.provenance')
    .bind(id, now, JSON.stringify({ ...(a.provenance ? JSON.parse(a.provenance) as object : {}), ...credit })).run();
  const auto = kinds.length ? 'asks' : 'goes';
  await begin(env, id, auto, kinds, now);
  return { auto, kinds, credited };
}

/** One whose time has come: read again as it stands now, and sent where nothing was seen and nobody stopped it meanwhile. */
export async function goNow(env: ByItselfEnv, id: string, now = Date.now()): Promise<State | null> {
  if (!byItselfOn(env) || !env.DB || !env.R2) return null;
  const db = env.DB;
  const p = await db.prepare("SELECT p.updated_at, p.made_at, p.link_gen, p.deleted_at, p.disabled_at, c.only_me FROM lounge_auto a JOIN pages p ON p.id = a.page_id JOIN people c ON c.id = p.made_by WHERE a.page_id = ? AND a.state = 'goes' AND a.due_at <= ? AND p.place = ''")
    .bind(id, now).first<{ updated_at: number; made_at: number; link_gen: number; deleted_at: number | null; disabled_at: number | null; only_me: number }>();
  if (!p) return null;
  // In the Trash, taken down, its link stopped, or its maker's works stay in Mine: it is over.
  if (p.deleted_at !== null || p.disabled_at !== null || p.link_gen < 1 || p.only_me) { await stops(db, id, now).run(); return 'stopped'; }
  const work = await workAt(env, id), kinds = work ? personalIn(work) : kindsOf(['own']);
  if (kinds.length) { await asks(db, id, kinds, now); return 'asks'; }
  // Taken in one step, of the page as it was read: stopped or changed since, it is not.
  const took = await db.prepare("UPDATE lounge_auto SET state = 'went', due_at = NULL, at = ?2 WHERE page_id = ?1 AND state = 'goes' AND EXISTS (SELECT 1 FROM pages WHERE id = ?1 AND updated_at = ?3) RETURNING page_id").bind(id, now, p.updated_at).first();
  if (!took) return null;
  const went = await wishLounge(env, id, now);
  if (went.lounge === 'no') {
    const again = now - p.made_at < TRIES_MS;
    await db.prepare("UPDATE lounge_auto SET state = ?2, due_at = ?3, at = ?4 WHERE page_id = ?1 AND state = 'went'").bind(id, again ? 'goes' : 'stopped', again ? now + WAIT_MS : null, now).run();
    return again ? 'goes' : 'stopped';
  }
  // Stopped, or changed, as it was going: out again.
  const still = await db.prepare('SELECT state FROM lounge_auto WHERE page_id = ?').bind(id).first<{ state: State }>();
  if (still?.state !== 'went' && still?.state !== 'sent') await db.batch([db.prepare('UPDATE pages SET lounge_at = NULL WHERE id = ?').bind(id), db.prepare('UPDATE page_checks SET lounge = 0 WHERE page_id = ?').bind(id), shuts(db, id)]);
  return still?.state ?? null;
}
/** The clock's: those due whose message was lost, oldest first. */
export async function goDue(env: ByItselfEnv, n = 40, now = Date.now()): Promise<string[]> {
  if (!byItselfOn(env) || !env.DB) return [];
  const ids = (await env.DB.prepare("SELECT page_id FROM lounge_auto WHERE state = 'goes' AND due_at <= ? ORDER BY due_at LIMIT ?").bind(now, n).all<{ page_id: string }>()).results.map((r) => r.page_id), went: string[] = [];
  for (const id of ids) if (await goNow(env, id, now).catch(() => null) === 'went') went.push(id);
  return went;
}

/** Where a work that went, or was to go, by itself stands, for the card in the chat; nothing for any other. */
export interface Stands { lounge?: 'goes' | 'rest' | 'asks' | 'in' | 'waits' | 'out'; /** ms until it goes, or it had left as it was held. */ left?: number; kinds?: Kind[] }
export async function standsOf(db: D1Database, id: string, now = Date.now()): Promise<Stands> {
  const a = await autoOf(db, id, now);
  if (!a) return {};
  if (a.state === 'goes' || a.state === 'asks') return { lounge: a.state, ...(a.left !== undefined ? { left: a.left } : {}), ...(a.kinds ? { kinds: a.kinds } : {}) };
  const p = await db.prepare(`SELECT p.lounge_at, k.lounge, (SELECT a.due_at - a.at FROM lounge_auto a WHERE a.page_id = p.id AND ${RESTS}) AS rests FROM pages p LEFT JOIN page_checks k ON k.page_id = p.id WHERE p.id = ?`).bind(id).first<{ lounge_at: number | null; lounge: number | null; rests: number | null }>();
  if (p && p.lounge_at === null && !p.lounge && p.rests) return { lounge: 'rest', left: p.rests };
  return { lounge: p?.lounge_at != null ? 'in' : p?.lounge ? 'waits' : 'out' };
}

/** The kinds, in words a person reads: "a phone number or an address to write to and somebody's name". */
export const kindsSaid = (kinds: readonly Kind[]): string => kinds.map((k) => KINDS[k]).reduce((a, b, i) => (i === 0 ? b : i === kinds.length - 1 ? `${a} and ${b}` : `${a}, ${b}`), '');
