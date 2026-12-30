import { COMPRESS, PAGE_ALL_MAX, PAGE_ASSET_MAX, PAGE_HTML_MAX } from '../page/limits.js';
import { fileOf } from '../page/paths.js';
import { kindOf } from '../page/bundle.js';
import { unpack } from '../page/unzip.js';
import { readUpTo } from '../safety/get.js';
import { same } from '../safety/same.js';
import { DROPS, dropPage, gonePage, keepWent, wentOf, type DropMsg, type State } from './drop.js';

/*
 * A page sent in pieces. An app whose tool calls are capped near 64 KB (claude.ai) cannot give publish_page a large html
 * or file in one argument: it starts an upload, appends its chunks by index, then publishes by the upload's id. The
 * chunks wait in R2 under tmp/mcp-uploads/{person}/{upload_id}/, for that person only, never listed or served, and go
 * once the page is up. The time is in the id, so an upload left behind is let go when the person starts the next one.
 * A model cannot hand over a file it holds in its code sandbox, only retype it (claude.ai, 12-21: 46 Explore works, none
 * uploaded), so an upload also has a put_url: the sandbox sends the file to it whole (curl -T), and it is kept as sent.
 * The url's key is kept only as its sha256, beside the upload's person, under tmp/mcp-upload-keys/{upload_id}.
 * A built app with hundreds of files goes as one upload of kind bundle: a zip of its built folder, unpacked here with its
 * paths (src/page/unzip.ts), so it costs one upload and one call to publish, not one of each per file.
 * An upload may also carry `then`: the publish_page or update_page call to make once its file arrives. The put_url runs
 * it and answers what that call would have, so a page goes up on one approval in the app, not two (owner 12-21: the
 * approval sheet asked again for update_page after start_page_upload), and its link comes back to curl, which does not
 * give up at the app's 60 s.
 * A sandbox that cannot reach tiffin leaves the put_url to the person: opened in their browser it is a page with one place
 * for the file, whose call is made on the runs queue (src/connector/drop.ts).
 * A put_url is its app's hand with no key in it, so it ends with the app: the upload remembers the app that started it,
 * and it is opened, given a file and run only while the person still lets that app make the call (`May`; mcp/send.ts mayStill).
 * An app disconnected, switched off, or no longer allowed the call is answered APP_NOT_CONNECTED, and nothing is kept.
 */
export const UPLOAD_HELD_MS = 24 * 60 * 60 * 1000;
/** One chunk, in characters: under the ~64 KB a call can carry once wrapped in JSON-RPC. */
export const CHUNK_MAX = 64 * 1024;
/** Indexes 0..999: one upload is read whole in one R2 list. */
export const PARTS_MAX = 1000;

export type Kind = 'html' | 'asset' | 'bundle';
/** The call to make once the file arrives: publish_page or update_page, with its arguments but the upload, made as `by`. */
export type Then = { tool: 'publish_page' | 'update_page'; args: Record<string, unknown>; by: string; app?: string };
type Meta = { kind: Kind; name: string | null; at: number; then?: Then; /** The app that started it, by its id. */ app?: string };
/** Whether an app may still make a tool's call for a person: 'gone' once it holds no key of theirs, 'off' while switched off or allowed less (src/connector/oauth.ts appMay). */
export type May = (person: string, app: string, tool: string) => Promise<'may' | 'off' | 'gone'>;
/** Whether the app that started this upload may still have it taken; an upload no app started is the person's own. */
const lets = async (may: May | undefined, person: string, meta: Meta): Promise<'may' | 'off' | 'gone'> => {
  const app = meta.app ?? meta.then?.app;
  return !may || !app ? 'may' : may(person, app, meta.then?.tool ?? 'start_page_upload');
};
const NOT_CONNECTED = { error: 'APP_NOT_CONNECTED', said: 'The app that started this upload is no longer connected to this tiffin, or is switched off, or may not make this call: nothing was kept. Its person connects it again in tiffin; then start a new upload.' };
/** Runs an upload's `then` for its person and says how it went, as the tool call would have. */
export type Finish = (person: string, then: Then) => Promise<{ ok: boolean; said: string; link?: string; today?: true }>;
/** Told of a file its put_url did not take, once the url's key was right: whose, by which app, why, its size where known (misses.ts). */
export type Note = (person: string, app: string | undefined, reason: string, size?: number) => Promise<void>;
export type UploadError = { error: 'NO_UPLOAD' | 'BAD_UPLOAD' | 'BAD_CHUNK' | 'UPLOAD_TOO_BIG' | 'UPLOAD_EMPTY' | 'UPLOAD_MISSING' | 'UPLOAD_NOT_HTML' | 'UPLOAD_NOT_ASSET' | 'UPLOAD_AND_HTML' | 'BAD_BUNDLE' | 'BAD_THEN'; missing?: number[] };

const ROOT = (person: string): string => `tmp/mcp-uploads/${person.replace(/[^\w-]/g, '')}/`;
const KEYS = 'tmp/mcp-upload-keys/';
const hex = async (b: Uint8Array | string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', typeof b === 'string' ? new TextEncoder().encode(b) : b)), (x) => x.toString(16).padStart(2, '0')).join('');
const fresh = (key: string, now: number): boolean => { const m = ID.exec(key); return !!m && now - parseInt(m[1]!, 36) <= UPLOAD_HELD_MS; };
const ID = /^up_([0-9a-z]{9})[0-9a-z]{16}$/;
const PART = /\/part_(\d+)$/;
const B64 = /^[A-Za-z0-9+/=]+$/;
const enc = new TextEncoder();
/** The most one upload may hold: a page's html, one of its files, or the whole of a page as a zip. */
const maxOf = (k: Kind): number => (k === 'html' ? PAGE_HTML_MAX : k === 'bundle' ? PAGE_ALL_MAX : PAGE_ASSET_MAX);

/** Every key under a prefix, page after page. */
async function keys(r2: R2Bucket, prefix: string): Promise<{ key: string; size: number }[]> {
  const out: { key: string; size: number }[] = [];
  let cursor: string | undefined;
  do {
    const page = await r2.list({ prefix, ...(cursor ? { cursor } : {}) });
    out.push(...page.objects.map((o) => ({ key: o.key, size: o.size })));
    cursor = page.truncated ? (page as { cursor?: string }).cursor : undefined;
  } while (cursor);
  return out;
}

/**
 * Uploads begun between two times and still waiting: one whose page went up is let go (dropUploads), so these never did.
 * Read from the keys, whose ids sort by time; nothing is changed. `size`: what of the file is here, 0 where nothing came.
 */
export async function unfinished(r2: R2Bucket, from: number, to: number, most = 100): Promise<{ id: string; at: number; person: string; app?: string; size: number }[]> {
  const out: { id: string; at: number; person: string; app?: string; size: number }[] = [];
  const page = await r2.list({ prefix: KEYS, startAfter: KEYS + 'up_' + from.toString(36).padStart(9, '0') });
  for (const { key } of page.objects) {
    const id = key.slice(KEYS.length), at = parseInt(ID.exec(id)?.[1] ?? '', 36);
    if (!(at >= from)) continue;
    if (at >= to || out.length >= most) break;
    const ptr = await r2.get(key);
    if (!ptr) continue;
    const { person } = JSON.parse(await ptr.text()) as { person: string };
    const [meta, held] = [await r2.get(ROOT(person) + id + '/meta.json'), await keys(r2, ROOT(person) + id + '/')];
    const { app } = meta ? JSON.parse(await meta.text()) as Meta : {} as Partial<Meta>;
    out.push({ id, at, person, ...(app ? { app } : {}), size: held.filter((o) => !o.key.endsWith('/meta.json')).reduce((n, o) => n + o.size, 0) });
  }
  return out;
}

/** The upload's meta, for its own person and within its time; nothing for any other id. */
async function metaOf(r2: R2Bucket, person: string, id: unknown, now: number): Promise<{ id: string; meta: Meta } | null> {
  const m = typeof id === 'string' ? ID.exec(id) : null;
  if (!m || now - parseInt(m[1]!, 36) > UPLOAD_HELD_MS) return null;
  const o = await r2.get(ROOT(person) + id + '/meta.json');
  if (!o) return null;
  try { return { id: id as string, meta: JSON.parse(await o.text()) as Meta }; } catch { return null; }
}

/** Starts an upload of a page's html or of one of its files, and gives its id. This person's old uploads are let go first. */
export async function startUpload(r2: R2Bucket, person: string, a: { kind?: unknown; name?: unknown; then?: unknown }, now = Date.now(), by = 'person', app?: string): Promise<{ id: string; key: string; /** The key as it is kept. */ hash: string } | UploadError> {
  if (a.kind !== 'html' && a.kind !== 'asset' && a.kind !== 'bundle') return { error: 'BAD_UPLOAD' };
  const then = thenOf(a.then, by, app);
  if (then === false) return { error: 'BAD_THEN' };
  // A file's path, folders and all, as a page keeps it (src/page/paths.ts).
  if (a.name !== undefined && !fileOf(a.name)) return { error: 'BAD_UPLOAD' };
  const old = (await keys(r2, ROOT(person)).catch(() => [])).filter((o) => {
    const m = ID.exec(o.key.slice(ROOT(person).length).split('/')[0] ?? '');
    return !m || now - parseInt(m[1]!, 36) > UPLOAD_HELD_MS;
  }).map((o) => o.key);
  // Keys of any person's uploads past their day go too: they open nothing any more. An id starts with its time and R2
  // lists in order, so the oldest are on the first page; the rest is never read, however many people are uploading.
  for (const at of [KEYS, DROPS]) old.push(...((await r2.list({ prefix: at }).catch(() => null))?.objects ?? []).map((o) => o.key).filter((k) => !fresh(k.slice(at.length), now)));
  for (let i = 0; i < old.length; i += 1000) await r2.delete(old.slice(i, i + 1000)).catch(() => undefined);
  const id = 'up_' + now.toString(36).padStart(9, '0') + Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => (b % 36).toString(36)).join('');
  const meta: Meta = { kind: a.kind, name: typeof a.name === 'string' ? a.name : null, at: now, ...(then ? { then } : {}), ...(app ? { app } : {}) };
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
  await r2.put(ROOT(person) + id + '/meta.json', JSON.stringify(meta), { httpMetadata: { contentType: 'application/json' } });
  const hash = await hex(key);
  await r2.put(KEYS + id, JSON.stringify({ person, key: hash }), { httpMetadata: { contentType: 'application/json' } });
  return { id, key, hash };
}

/** An upload's file kept as it came, whole. */
export const keepWhole = async (r2: R2Bucket, person: string, id: string, bytes: Uint8Array): Promise<void> => { await r2.put(ROOT(person) + id + '/whole', bytes); };

/** `then` as given: none, a call to make, or false where it is neither publish_page nor update_page with arguments. */
function thenOf(t: unknown, by: string, app?: string): Then | null | false {
  if (t === undefined) return null;
  const o = t && typeof t === 'object' ? t as { tool?: unknown; arguments?: unknown } : null;
  if (!o || (o.tool !== 'publish_page' && o.tool !== 'update_page') || !o.arguments || typeof o.arguments !== 'object' || Array.isArray(o.arguments)) return false;
  return { tool: o.tool, args: o.arguments as Record<string, unknown>, by, ...(app ? { app } : {}) };
}

/** The upload put in the call's arguments: the page itself (html or a zip) as upload_id, a file as one more asset. */
function withUpload(then: Then, id: string, kind: Kind, name: string | null): Record<string, unknown> {
  if (kind !== 'asset') return { ...then.args, upload_id: id };
  const assets = Array.isArray(then.args.assets) ? then.args.assets : [];
  return { ...then.args, assets: [...assets, { name: name ?? undefined, upload_id: id }] };
}

/**
 * The put_url's answer: the whole file as its body, from a code sandbox (curl -T), kept as sent in place of any chunks.
 * Answers its size and sha256, so the sender can check them against the file it holds, and where the upload carries
 * `then`, how that call went. A call refused keeps the upload, so the agent can fix the page and call again with it.
 */
export async function putUpload(request: Request, r2: R2Bucket, id: string, now = Date.now(), finish?: Finish, queue?: DropQueue, limit?: Limit, may?: May, note?: Note): Promise<Response> {
  if (request.method === 'GET' || request.method === 'HEAD') return openUpload(request, r2, id, now, may);
  if (request.method !== 'PUT' && request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD, PUT, POST' } });
  const ptr = ID.test(id) ? await r2.get(KEYS + id) : null;
  if (!ptr || !fresh(id, now)) return Response.json({ error: 'NO_UPLOAD' }, { status: 404 });
  const { person, key } = JSON.parse(await ptr.text()) as { person: string; key: string };
  const given = new URL(request.url).searchParams.get('k') ?? '';
  if (!given || !same(await hex(given), key)) return Response.json({ error: 'FORBIDDEN' }, { status: 403 });
  const up = await metaOf(r2, person, id, now);
  if (!up) return Response.json({ error: 'NO_UPLOAD' }, { status: 404 });
  // The app's hand, and the app is gone or off: no file is read. Disconnected for good, the upload is let go with it;
  // switched off, it waits out its day, for the person may switch the app back on.
  const still = await lets(may, person, up.meta), sent = Number(request.headers.get('content-length') ?? 0);
  const refused = async (reason: string, size?: number): Promise<void> => note?.(person, up.meta.app, reason, size);
  if (still !== 'may') {
    await refused('APP_NOT_CONNECTED', sent || undefined);
    if (still === 'gone') await dropUploads(r2, person, [id]);
    return Response.json(NOT_CONNECTED, { status: 403 });
  }
  // By the upload, not the address: one page's many files may come from one sandbox, and many people's sandboxes share one.
  if (limit && !(await limit.limit({ key: id })).success) { await refused('TOO_MANY', sent || undefined); return Response.json({ error: 'TOO_MANY' }, { status: 429, headers: { 'retry-after': '60' } }); }
  // The person's own browser sends it (src/connector/drop.ts): one file at a time, its call made apart from this request.
  const drop = request.headers.get('x-tiffin-drop') === '1';
  if (drop && (await wentOf(r2, id, key, now))?.state === 'playing') return Response.json({ upload_id: id, state: 'playing' });
  const max = maxOf(up.meta.kind);
  if (sent > max) { await refused('UPLOAD_TOO_BIG', sent); return Response.json({ error: 'UPLOAD_TOO_BIG', max, fix: COMPRESS }, { status: 413 }); }
  // A body that says no length (curl -T -) is read no further than the most it may be.
  const { bytes, whole } = await readUpTo(request, max);
  if (!whole) { await refused('UPLOAD_TOO_BIG'); return Response.json({ error: 'UPLOAD_TOO_BIG', max, fix: COMPRESS }, { status: 413 }); }
  if (!bytes.length) { await refused('UPLOAD_EMPTY', 0); return Response.json({ error: 'UPLOAD_EMPTY' }, { status: 400 }); }
  const prefix = ROOT(person) + id + '/';
  const parts = (await keys(r2, prefix)).filter((o) => PART.test(o.key)).map((o) => o.key);
  for (let i = 0; i < parts.length; i += 1000) await r2.delete(parts.slice(i, i + 1000));
  await r2.put(prefix + 'whole', bytes);
  const got = { upload_id: id, bytes: bytes.length, sha256: await hex(bytes) };
  if (drop) {
    if (!up.meta.then || !finish) { await keepWent(r2, id, key, { state: 'kept' }); return Response.json({ ...got, state: 'kept' }); }
    await keepWent(r2, id, key, { state: 'playing', at: now });
    if (queue) await queue.send({ drop: id, person });
    else await runDrop(r2, { drop: id, person }, finish, now);
    return Response.json({ ...got, ...(await wentOf(r2, id, key, now)) });
  }
  if (!up.meta.then || !finish) return Response.json(got);
  return Response.json({ ...got, then: { tool: up.meta.then.tool, ...(await finish(person, { ...up.meta.then, args: withUpload(up.meta.then, id, up.meta.kind, up.meta.name) })) } });
}

/** One of wrangler.toml's [[ratelimits]]; a Worker without it has no limit. */
export interface Limit { limit(o: { key: string }): Promise<{ success: boolean }> }
/** Where a drop's call is handed on. */
export interface DropQueue { send(m: DropMsg, o?: { delaySeconds: number }): Promise<unknown> }
/** Past what a Worker may still do after its answer (30 s): a call not made by then is made on the queue. */
const AGAIN_S = 45;
/** The seconds such a call waits for the phone's word (src/make/inspect.ts), so it ends within those 30: the look goes on after the page is up. */
export const DROP_WAIT_S = '12';
/**
 * A dropped file goes up at once, after the answer, whoever else is putting one up: a queue takes on more consumers only
 * as they finish, so files sent together would wait for one another. The runs queue makes the call only where that was cut
 * off (runDrop leaves one that is already made).
 */
export const dropsOf = (env: { R2?: R2Bucket; RUNS?: unknown; WAIT?: (p: Promise<unknown>) => void }, finish: Finish, may?: May, note?: Note): DropQueue | undefined => {
  const queue = env.RUNS as DropQueue | undefined, { WAIT, R2 } = env;
  if (!queue || !WAIT || !R2) return queue;
  return { send: async (m) => { await queue.send(m, { delaySeconds: AGAIN_S }); WAIT(runDrop(R2, m, finish, Date.now(), may, note)); } };
};

/** The put_url opened in a browser: the place to put the file, or the page it became. It changes nothing: a chat may fetch a link to preview it. */
async function openUpload(request: Request, r2: R2Bucket, id: string, now: number, may?: May): Promise<Response> {
  const json = (request.headers.get('accept') ?? '').includes('application/json');
  const none = (status: number): Response => (json ? Response.json({ error: status === 403 ? 'FORBIDDEN' : 'NO_UPLOAD' }, { status }) : gonePage(status));
  if (!ID.test(id) || !fresh(id, now)) return none(404);
  const given = await hex(new URL(request.url).searchParams.get('k') ?? '');
  const ptr = await r2.get(KEYS + id), held = ptr ? JSON.parse(await ptr.text()) as { person: string; key: string } : null;
  if (held && !same(held.key, given)) return none(403);
  // Its app no longer let in: an ended link, with no place for a file.
  const mine = held ? (await metaOf(r2, held.person, id, now))?.meta : undefined;
  if (held && mine && (await lets(may, held.person, mine)) !== 'may') return none(403);
  const went: State | null = await wentOf(r2, id, given, now) ?? (held ? { state: 'open' } : null);
  // The upload goes once its page is up; what is left is how it went.
  if (!went || (!held && went.state === 'back')) return none(404);
  if (json) return Response.json(went, { headers: { 'cache-control': 'no-store' } });
  if (went.state === 'up') return new Response(null, { status: 303, headers: { location: went.link, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
  const meta = mine;
  const title = meta?.then?.args.title ?? meta?.then?.args.file ?? meta?.name;
  return dropPage({ kind: meta?.kind ?? 'bundle', title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 80) : null, max: maxOf(meta?.kind ?? 'bundle'), went });
}

/**
 * A dropped file's call, made on the queue: the same call a sandbox's curl would have made, and how it went is kept for
 * the link. The craft check that sends a new page back once to its agent is not asked here: the person carried the file
 * themself, and would have to carry it again. What the gate refuses is refused all the same.
 */
export async function runDrop(r2: R2Bucket, d: DropMsg, finish: Finish, now = Date.now(), may?: May, note?: Note): Promise<void> {
  const ptr = await r2.get(KEYS + d.drop), up = await metaOf(r2, d.person, d.drop, now);
  if (!ptr || !up?.meta.then) return;
  const { key } = JSON.parse(await ptr.text()) as { key: string };
  if ((await wentOf(r2, d.drop, key, now))?.state !== 'playing') return;
  // The app was ended between the file and its turn on the queue: its call is not made.
  if ((await lets(may, d.person, up.meta)) !== 'may') { await note?.(d.person, up.meta.app, 'APP_NOT_CONNECTED'); await keepWent(r2, d.drop, key, { state: 'back', said: NOT_CONNECTED.said }); return; }
  const args = withUpload(up.meta.then, up.id, up.meta.kind, up.meta.name);
  if (up.meta.then.tool === 'publish_page') args.keep_as_is ??= 'The person sent it themself';
  const r = await finish(d.person, { ...up.meta.then, args }).catch((e: unknown) => {
    console.error(JSON.stringify({ level: 'error', event: 'drop.failed', upload: d.drop, message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' }));
    return { ok: false, said: 'tiffin could not play it just now. Send it again.' } as Awaited<ReturnType<Finish>>;
  });
  console.log(JSON.stringify({ level: 'info', event: 'drop.went', upload: d.drop, ok: r.ok, by: up.meta.then.by }));
  await keepWent(r2, d.drop, key, !r.ok ? { state: 'back', said: r.said, ...(r.today ? { today: true } : {}) } : r.link ? { state: 'up', link: r.link } : { state: 'kept' });
}

/**
 * Keeps one chunk at its index; the same index sent again replaces it. Html is UTF-8 text; a file is base64, cut
 * anywhere. Refused at once when it would carry the upload past what a page's html or one file may be.
 */
/** The most pieces whose sum an answer reads back and hashes, so one call stays within a Worker's reads. */
export const TOGETHER_MAX = 200;
export interface Appended { parts: number; bytes: number; piece: { bytes: number; sha256: string }; together?: { last: number; bytes: number; sha256: string } }

/**
 * One piece kept, answered with what arrived (12-21: an agent saw a piece ending in a newline come out a byte short, and
 * a count alone could not say which piece, nor catch a change of the same length): the piece's bytes and sha256, of its
 * text as received, and while pieces 0 to the last are all here (up to TOGETHER_MAX), their bytes and sha256 together.
 */
export async function appendChunk(r2: R2Bucket, person: string, a: { upload_id?: unknown; index?: unknown; chunk?: unknown }, now = Date.now()): Promise<Appended | UploadError> {
  const up = await metaOf(r2, person, a.upload_id, now);
  if (!up) return { error: 'NO_UPLOAD' };
  const i = a.index;
  if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= PARTS_MAX) return { error: 'BAD_CHUNK' };
  if (typeof a.chunk !== 'string' || !a.chunk || a.chunk.length > CHUNK_MAX) return { error: 'BAD_CHUNK' };
  const chunk = up.meta.kind !== 'html' ? a.chunk.replace(/\s+/g, '') : a.chunk;
  if (up.meta.kind !== 'html' && !B64.test(chunk)) return { error: 'BAD_CHUNK' };
  const body = enc.encode(chunk);
  const prefix = ROOT(person) + up.id + '/';
  const others = (await keys(r2, prefix)).filter((o) => PART.test(o.key) && o.key !== `${prefix}part_${i}`);
  const bytes = others.reduce((n, o) => n + o.size, 0) + body.byteLength;
  // A file's chunks are base64: four characters carry three bytes.
  if ((up.meta.kind === 'html' ? bytes : Math.floor(bytes * 0.75)) > maxOf(up.meta.kind)) return { error: 'UPLOAD_TOO_BIG' };
  await r2.put(`${prefix}part_${i}`, body);
  const out: Appended = { parts: others.length + 1, bytes, piece: { bytes: body.byteLength, sha256: await hex(body) } };
  const have = new Set([i, ...others.map((o) => Number(PART.exec(o.key)?.[1]))]), last = Math.max(...have);
  if (have.size === last + 1 && have.size <= TOGETHER_MAX) {
    const all = await Promise.all(Array.from({ length: last + 1 }, (_, k) => (k === i ? Promise.resolve(body) : r2.get(`${prefix}part_${k}`).then(async (o) => (o ? new Uint8Array(await o.arrayBuffer()) : null)))));
    if (all.every((x): x is Uint8Array => x !== null)) {
      const joined = new Uint8Array(all.reduce((n, x) => n + x.byteLength, 0));
      let at = 0; for (const x of all) { joined.set(x, at); at += x.byteLength; }
      out.together = { last, bytes: joined.byteLength, sha256: await hex(joined) };
    }
  }
  return out;
}

/** The whole of an upload, its chunks in order; refused, naming them, when any before the last is missing. */
async function assemble(r2: R2Bucket, person: string, id: unknown, want: Kind, now: number): Promise<{ id: string; text: string; name: string | null; bytes?: Uint8Array; kind: Kind } | UploadError> {
  const up = await metaOf(r2, person, id, now);
  if (!up) return { error: 'NO_UPLOAD' };
  // The page's own upload_id takes its html, or the whole page as a zip.
  if (up.meta.kind !== want && !(want === 'html' && up.meta.kind === 'bundle')) return { error: want === 'html' ? 'UPLOAD_NOT_HTML' : 'UPLOAD_NOT_ASSET' };
  const prefix = ROOT(person) + up.id + '/';
  // Sent whole to its put_url: as it came.
  const whole = await r2.get(prefix + 'whole');
  if (whole) {
    const bytes = new Uint8Array(await whole.arrayBuffer());
    return { id: up.id, text: up.meta.kind === 'html' ? new TextDecoder().decode(bytes) : '', name: up.meta.name, bytes, kind: up.meta.kind };
  }
  const have = new Set((await keys(r2, prefix)).map((o) => PART.exec(o.key)).filter((m): m is RegExpExecArray => !!m).map((m) => Number(m[1])));
  if (!have.size) return { error: 'UPLOAD_EMPTY' };
  const last = Math.max(...have);
  const missing = Array.from({ length: last + 1 }, (_, i) => i).filter((i) => !have.has(i));
  if (missing.length) return { error: 'UPLOAD_MISSING', missing };
  const parts = await Promise.all(Array.from({ length: last + 1 }, (_, i) => r2.get(`${prefix}part_${i}`).then((o) => (o ? o.text() : null))));
  if (parts.some((p) => p === null)) return { error: 'UPLOAD_MISSING', missing: parts.flatMap((p, i) => (p === null ? [i] : [])) };
  const text = parts.join('');
  if (up.meta.kind !== 'bundle') return { id: up.id, text, name: up.meta.name, kind: up.meta.kind };
  try { return { id: up.id, text: '', name: up.meta.name, bytes: Uint8Array.from(atob(text), (c) => c.charCodeAt(0)), kind: 'bundle' }; } catch { return { error: 'BAD_BUNDLE' }; }
}

/**
 * publish_page's arguments with every upload put together: upload_id becomes html, and an asset's upload_id becomes its
 * base64. Gives the uploads it used, to let go of once the page is up. Arguments with no upload come back as they were.
 */
export async function fromUploads(r2: R2Bucket, person: string, args: Record<string, unknown>, now = Date.now()): Promise<{ args: Record<string, unknown>; used: string[]; left?: string[] } | UploadError> {
  const used: string[] = [];
  const out = { ...args };
  let left: string[] | undefined, unpacked: unknown[] = [];
  if (args.upload_id !== undefined) {
    if (args.html !== undefined) return { error: 'UPLOAD_AND_HTML' };
    const got = await assemble(r2, person, args.upload_id, 'html', now);
    if ('error' in got) return got;
    if (got.kind === 'bundle') {
      // A built folder as one zip: its index.html is the page, and its files go in beside any assets sent with it.
      const page = await unpack(got.bytes!, PAGE_ALL_MAX, kindOf);
      if ('error' in page) return page;
      out.html = page.html; unpacked = page.assets; left = page.left;
      if (args.assets === undefined) out.assets = unpacked;
    } else out.html = got.text;
    used.push(got.id);
    delete out.upload_id;
  }
  if (Array.isArray(args.assets)) {
    const assets: unknown[] = [];
    for (const a of args.assets) {
      const id = a && typeof a === 'object' ? (a as { upload_id?: unknown }).upload_id : undefined;
      if (id === undefined) { assets.push(a); continue; }
      const got = await assemble(r2, person, id, 'asset', now);
      if ('error' in got) return got;
      const { upload_id: _, ...rest } = a as Record<string, unknown>;
      // Bytes sent whole go in as they are; chunks of base64 are decoded once, by publishPage.
      assets.push(got.bytes ? { ...rest, name: rest.name ?? got.name, bytes: got.bytes } : { ...rest, name: rest.name ?? got.name, base64: got.text });
      used.push(got.id);
    }
    // A file sent beside a zip takes the place of the zip's own copy at the same path (12-21: Draw Anything's scripts
    // sent again beside its zip were refused as named twice); a name that is no path is left for publishPage to refuse.
    const sent = new Set(assets.map((a) => fileOf((a as { name?: unknown }).name)).filter(Boolean));
    out.assets = [...unpacked.filter((a) => !sent.has(fileOf((a as { name?: unknown }).name))), ...assets];
  }
  return { args: out, used, ...(left ? { left } : {}) };
}

/** Lets go of uploads once what they carried is kept. */
export async function dropUploads(r2: R2Bucket, person: string, ids: readonly string[]): Promise<void> {
  for (const id of ids) {
    if (!ID.test(id)) continue;
    const ks = [...(await keys(r2, ROOT(person) + id + '/').catch(() => [])).map((o) => o.key), KEYS + id];
    for (let i = 0; i < ks.length; i += 1000) await r2.delete(ks.slice(i, i + 1000)).catch(() => undefined);
  }
}
