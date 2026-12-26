import { personOf } from '../account/auth.js';
import { COMPRESS, PAGE_ALL_MAX, PAGE_ASSET_MAX, PAGE_HTML_MAX } from '../page/limits.js';
import { readUpTo } from '../safety/get.js';
import { keepWent, type State } from './drop.js';
import { filmIn, filmPage } from './film.js';
import { keepWhole, dropsOf, runDrop, startUpload, type Finish, type Kind, type Limit } from './uploads.js';

/*
 * A page's file put up by the person with no agent in between (owner 2026-12-25): chosen in Mine, or shared to tiffin from
 * another app on Android (the manifest's share_target). An agent that makes a page and cannot send it still leaves its
 * person a file. It takes the way a dropped file takes (drop.ts): kept at once, put up on the queue through the same gate,
 * and how it went is read at its own address. Nothing is asked: a page's name is in its file (`namedBy`).
 */
export const FILE_IN = '/api/upload', SHARE_IN = '/share';
/** What another app may share here: a page's html, a built app's zip, or a film. */
export const SHARE_TARGET = { action: SHARE_IN, method: 'POST', enctype: 'multipart/form-data', params: { files: [{ name: 'page', accept: ['text/html', '.html', '.htm', 'application/zip', 'application/x-zip-compressed', '.zip', 'video/mp4', '.mp4', 'video/quicktime', '.mov', 'video/webm', '.webm'] }] } };

const MARKUP = /<(?:!doctype\s+html|html|head|body|title|style|script|svg|canvas|main|div)\b/i;
/** What a file is, by what is in it: its name and type are the sending app's word. */
export function kindIn(bytes: Uint8Array): Extract<Kind, 'html' | 'bundle'> | 'film' | null {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4) return 'bundle';
  if (filmIn(bytes)) return 'film';
  return MARKUP.test(new TextDecoder().decode(bytes.subarray(0, 65_536))) ? 'html' : null;
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const plain = (s: string): string => s.replace(/<[^>]*>/g, ' ').replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, d: string | undefined, x: string | undefined, n: string | undefined) => {
  if (n) return NAMED[n.toLowerCase()] ?? all;
  const c = d ? Number(d) : parseInt(x!, 16);
  return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : all;
}).replace(/\s+/g, ' ').trim();
/** Names a tool gives every page it makes: they name no work. */
const NOBODY = /^(?:document|untitled(?: document)?|index|home|page|app|my app|vite(?: \+ \w+)*|react app|download(?:ed)?|file|code|canvas|dist|build|site|website|img|vid|video|movie|film|clip|output|screen ?recording|rpreplay final)(?:[ _-]*\(?\d+\)?)?$/i;

/** A page's name with nobody asked: its title, else its first heading, else its file's name, else the day it came. */
export function namedBy(html: string, file: string, now = Date.now()): string {
  const body = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, '');
  const found = [/<title\b[^>]*>([\s\S]*?)<\/title>/i, /<h1\b[^>]*>([\s\S]*?)<\/h1>/i].map((r) => plain(r.exec(body)?.[1] ?? ''));
  const stem = file.split(/[\\/]/).pop()!.replace(/\.(?:html?|zip|mp4|m4v|mov|webm)$/i, '').replace(/[-_\s]+/g, ' ').trim();
  const name = [...found, stem].find((n) => n && !NOBODY.test(n)) ?? `Page of ${new Date(now).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`;
  return [...name].slice(0, 80).join('').trim();
}

interface Env { DB?: D1Database; R2?: R2Bucket; UPLOAD_LIMIT?: Limit; RUNS?: unknown; WAIT?: (p: Promise<unknown>) => void }
type Refused = 'EMPTY' | 'TOO_BIG' | 'FILM_TOO_BIG' | 'NOT_A_PAGE' | 'TOO_MANY';

/** The file kept and its call handed on; answers the address its going up is read at. */
async function takeIn(env: Env & { R2: R2Bucket }, person: string, bytes: Uint8Array, name: string, finish: Finish): Promise<{ at: string } | { error: Refused }> {
  if (!bytes.length) return { error: 'EMPTY' };
  const kind = kindIn(bytes);
  if (!kind) return { error: 'NOT_A_PAGE' };
  if (kind === 'film' && bytes.length > PAGE_ASSET_MAX) return { error: 'FILM_TOO_BIG' };
  if (bytes.length > (kind === 'html' ? PAGE_HTML_MAX : PAGE_ALL_MAX)) return { error: 'TOO_BIG' };
  if (env.UPLOAD_LIMIT && !(await env.UPLOAD_LIMIT.limit({ key: 'file:' + person })).success) return { error: 'TOO_MANY' };
  const now = Date.now(), file = name.slice(0, 200), film = kind === 'film' ? `film.${filmIn(bytes)}` : null;
  // A film is its page's one file; the page around it is tiffin's, and only plays it.
  const up = await startUpload(env.R2, person, film ? { kind: 'asset', name: film, then: { tool: 'publish_page', arguments: { file, html: filmPage(namedBy('', file, now), film) } } } : { kind, then: { tool: 'publish_page', arguments: { file } } }, now);
  if ('error' in up) throw new Error(up.error);
  await keepWhole(env.R2, person, up.id, bytes);
  await keepWent(env.R2, up.id, up.hash, { state: 'playing', at: now } satisfies State);
  const queue = dropsOf(env, finish);
  if (queue) await queue.send({ drop: up.id, person }); else await runDrop(env.R2, { drop: up.id, person }, finish, now);
  return { at: `/mcp/upload/${up.id}?k=${up.key}` };
}

const STATUS: Record<Refused, number> = { EMPTY: 400, NOT_A_PAGE: 415, TOO_BIG: 413, FILM_TOO_BIG: 413, TOO_MANY: 429 };
const to = (location: string): Response => new Response(null, { status: 303, headers: { location, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });

export async function fileIn(request: Request, env: Env, finish: Finish): Promise<Response | null> {
  const url = new URL(request.url);
  if (request.method !== 'POST' || (url.pathname !== FILE_IN && url.pathname !== SHARE_IN)) return null;
  const share = url.pathname === SHARE_IN;
  const no = (error: string, status: number): Response => (share ? to('/?share=' + error) : Response.json({ error, ...(error === 'TOO_BIG' ? { fix: COMPRESS } : {}) }, { status, headers: { 'cache-control': 'no-store' } }));
  // The phone's own share sheet opens /share, never a page of another site: a form there cannot put a page in someone's Mine.
  if (share ? /^(?:cross|same)-site$/.test(request.headers.get('sec-fetch-site') ?? '') : request.headers.get('x-tiffin') !== '1') return share ? to('/') : no('FORBIDDEN', 403);
  const p = env.DB ? await personOf(request, env.DB) : null;
  if (!p) return no('SIGN_IN', 401);
  if (!env.R2) return no('NOT_HERE', 404);
  // Read no further than a page may weigh, whatever length it says; a form's own lines take a little more.
  const most = PAGE_ALL_MAX + (share ? 65_536 : 0);
  if (Number(request.headers.get('content-length') ?? 0) > most) return no('TOO_BIG', 413);
  const read = await readUpTo(request, most);
  if (!read.whole) return no('TOO_BIG', 413);
  let bytes = read.bytes, name = url.searchParams.get('name') ?? '';
  if (share) {
    const form = await new Response(bytes, { headers: { 'content-type': request.headers.get('content-type') ?? '' } }).formData().catch(() => null), file = form?.get('page') as unknown;
    if (!file || typeof file === 'string') return no('NOT_A_PAGE', 415);
    bytes = new Uint8Array(await (file as File).arrayBuffer()); name = (file as File).name;
  }
  const got = await takeIn({ ...env, R2: env.R2 }, p.id, bytes, name, finish);
  if ('error' in got) return no(got.error, STATUS[got.error]);
  return share ? to(got.at) : Response.json(got, { headers: { 'cache-control': 'no-store' } });
}
