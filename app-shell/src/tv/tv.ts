import { personOf, sessionHash } from '../account/auth.js';
import { held, hold, take } from '../account/held.js';
import { randomId } from '../account/google.js';
import { same } from '../safety/same.js';
import { loungePages, loungeSince, pagesOf as ownPages, placeOf, rowOf } from '../page/bundle.js';
import { canSee, filesKey, type LinkEnv } from '../page/link.js';
import { latest } from '../page/versions.js';
import { nextOf } from '../page/next.js';
import { tvFrameViewer } from './frame.js';

/*
 * Tiffin TV's phone pairing (Step 2): the set on the gate asks for a 4-digit code and a session of its own; a phone signed
 * in at /tv/pair?c=XXXX claims that code, and from then on the set may list that person's Mine and play it, the phone
 * controls the set (remote keys, a page to open) and may leave an @agent ask on the work the set is playing.
 *
 * Who is who:
 *  - The TV holds two opaque bearer secrets made when it asked for the code: `token` (state, feed, playing, hear) and
 *    `frame` (the play frame's `tvk`). Only their SHA-256 is kept (D1 `held`), so a read of the store opens nothing.
 *  - The phone is the app's own signed-in session (its cookie); it may command only the TV it claimed (`userId`).
 *  - A TV is paired once a person claimed its code: until then it plays the public Lounge alone, and cannot read Mine.
 *
 * Everything lives in the short-lived `held` table (src/account/held.ts): the code 10 minutes, the session 12 hours from
 * the last call of either side.
 */
export interface TvEnv extends LinkEnv { DB?: D1Database; PLACE?: string; LOUNGE_SINCE?: string }

export const TV_CODE_S = 10 * 60;
export const TV_SESSION_S = 12 * 60 * 60;
export const TV_ASK_TRIES = 30;
export const TV_COMMANDS_KEPT = 24;
export const TV_KINDS = ['next', 'prev', 'play', 'pause', 'again', 'shelf', 'openPage', 'reloadCurrent'] as const;
export type TvKind = (typeof TV_KINDS)[number];

export interface TvCommand { seq: number; kind: TvKind; page?: string; at: number }
export interface TvPlaying { id: string; title: string; at: number; paused: boolean; /** The page's version and waiting change when last read: another means a new revision arrived. */ rev: string }
export interface TvSess {
  code: string | null;
  hash: string;
  frameHash: string;
  userId: string | null;
  name: string | null;
  pairedAt: number | null;
  createdAt: number;
  seq: number;
  commands: TvCommand[];
  playing: TvPlaying | null;
}

const TV_ID = /^tv_[A-Za-z0-9_-]{8,32}$/;
const TV_TOKEN = /^Bearer (tv_[A-Za-z0-9_-]{8,32})\.([A-Za-z0-9_-]{16,64})$/;
export const PAGE_ID = /^pg_[a-z0-9]{12,32}$/;

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const sessKey = (tv: string): string => 'tv:sess:' + tv;
const codeKey = (code: string): string => 'tv:code:' + code;

/** Four digits from four random bytes. */
export function codeOf(bytes: ArrayLike<number>): string {
  const n = (((bytes[0] ?? 0) << 24) | ((bytes[1] ?? 0) << 16) | ((bytes[2] ?? 0) << 8) | (bytes[3] ?? 0)) >>> 0;
  return String(n % 10000).padStart(4, '0');
}
const newCode = (): string => codeOf(crypto.getRandomValues(new Uint8Array(4)));

/** The TV that carries this bearer token, where the session still stands and the secret is its own. */
async function tvOf(request: Request, env: TvEnv, want: string | null = null): Promise<{ tv: string; sess: TvSess } | null> {
  const db = env.DB, m = TV_TOKEN.exec(request.headers.get('authorization') ?? '');
  if (!db || !m || (want && m[1] !== want)) return null;
  const sess = await held<TvSess>(db, sessKey(m[1]!));
  if (!sess || !same(sess.hash, await sessionHash(m[2]!))) return null;
  return { tv: m[1]!, sess };
}

export { tvFrameViewer };

/** The person a paired TV's bearer token stands for, for the routes that ask who is speaking with only a cookie's eye (src/hear/hear.ts). */
export async function tvPerson(request: Request, env: TvEnv): Promise<{ id: string } | null> {
  const c = await tvOf(request, env);
  return c?.sess.userId ? { id: c.sess.userId } : null;
}

/** What the person the TV is paired to is called, for the TV's gate and the phone's header. */
const userOf = (sess: TvSess): { name: string } | null => (sess.userId ? { name: sess.name ?? '' } : null);

/** The version of a page as the TV should see it: its latest version and the change that waits, apart. */
async function revOf(env: TvEnv, id: string): Promise<{ rev: string; title: string | null }> {
  const [v, n, row] = await Promise.all([latest(env.DB!, id), nextOf(env.DB!, id), rowOf(env.DB!, id, placeOf(env))]);
  return { rev: `${v?.version ?? 0}:${n?.name ?? ''}`, title: row?.title ?? null };
}

/** The session as the TV read it: its title and revision brought up to the page's own, saying whether they moved. */
async function refreshed(env: TvEnv, sess: TvSess): Promise<{ sess: TvSess; moved: boolean }> {
  if (!sess.playing) return { sess, moved: false };
  const { rev, title } = await revOf(env, sess.playing.id).catch(() => ({ rev: sess.playing!.rev, title: null }));
  if (rev === sess.playing.rev && (!title || title === sess.playing.title)) return { sess, moved: false };
 return { sess: { ...sess, playing: { ...sess.playing, rev, ...(title ? { title } : {}) } }, moved: rev !== sess.playing.rev };
}

const save = (db: D1Database, tv: string, sess: TvSess): Promise<void> => hold(db, sessKey(tv), sess, TV_SESSION_S);
const view = (sess: TvSess): { id: string; title: string; paused: boolean; at: number; rev: string } | null => (sess.playing
  ? { id: sess.playing.id, title: sess.playing.title, paused: sess.playing.paused, at: sess.playing.at, rev: sess.playing.rev } : null);

/**
 * The pairing and remote routes: `/api/tv/pair`, `/api/tv/pair/claim`, `/api/tv/state`, `/api/tv/command`, `/api/tv/playing`
 * and `/api/tv/feed`. Null for anything else.
 */
export async function tv(request: Request, env: TvEnv): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname, method = request.method;
  if (!path.startsWith('/api/tv/')) return null;
  const db = env.DB;
  if (!db) return json({ error: 'NOT_HERE' }, 404);

  // ---- The TV asks for a code and a session of its own.
  if (path === '/api/tv/pair' && method === 'POST') {
    let code = newCode();
    for (let i = 0; i < 24 && (await held(db, codeKey(code))); i++) code = newCode();
    if (await held(db, codeKey(code))) return json({ error: 'BUSY' }, 503);
    const id = 'tv_' + randomId(12), secret = randomId(32), frameSecret = randomId(32), now = Date.now();
    const sess: TvSess = { code, hash: await sessionHash(secret), frameHash: await sessionHash(frameSecret), userId: null, name: null, pairedAt: null, createdAt: now, seq: 0, commands: [], playing: null };
    await hold(db, codeKey(code), { tv: id }, TV_CODE_S);
    await save(db, id, sess);
    // The phone reads `c` (the QR and the four digits) and the set keeps its two bearer keys for itself: `tv_….<secret>`.
    return json({ code, tv: id, token: `${id}.${secret}`, frame: `${id}.${frameSecret}`, expires_in: TV_CODE_S });
  }

  // ---- The phone, signed in, binds the code's TV to itself.
  if (path === '/api/tv/pair/claim' && method === 'POST') {
    if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    const p = await personOf(request, db);
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const b = await request.json().catch(() => null) as { c?: unknown } | null;
    const c = typeof b?.c === 'string' ? b.c : '';
    if (!/^\d{4}$/.test(c)) return json({ error: 'BAD_CODE' }, 400);
    // A person has so many tries in ten minutes: a 4-digit code is not something to walk through.
    const tries = (await held<{ n: number }>(db, 'tv:try:' + p.id))?.n ?? 0;
    if (tries >= TV_ASK_TRIES) return json({ error: 'TOO_MANY' }, 429);
    await hold(db, 'tv:try:' + p.id, { n: tries + 1 }, TV_CODE_S);
    const at = await take<{ tv: string }>(db, codeKey(c));
    if (!at) return json({ error: 'NO_CODE' }, 404);
    const sess = await held<TvSess>(db, sessKey(at.tv));
    if (!sess) return json({ error: 'NO_CODE' }, 404);
    if (sess.userId && sess.userId !== p.id) return json({ error: 'TAKEN' }, 409);
    const bound: TvSess = { ...sess, code: null, userId: p.id, name: p.name, pairedAt: sess.pairedAt ?? Date.now() };
    await save(db, at.tv, bound);
    return json({ ok: true, tv: at.tv, paired: true, user: { name: p.name }, playing: view(bound) });
  }

  // ---- State: the TV polls with its bearer token (commands since `after` come with it); the phone polls with its cookie.
  if (path === '/api/tv/state' && method === 'GET') {
    const id = url.searchParams.get('tv') ?? '';
    if (!TV_ID.test(id)) return json({ error: 'NOT_FOUND' }, 404);
    const tvCall = await tvOf(request, env, id);
    const p = tvCall ? null : await personOf(request, db);
    const stored = tvCall?.sess ?? await held<TvSess>(db, sessKey(id));
    if (!stored) return json({ error: 'NO_SESSION' }, 404);
    if (!tvCall && !(p && stored.userId === p.id)) return json({ error: 'SIGN_IN' }, 401);
    const { sess } = await refreshed(env, stored);
    await save(db, id, sess);
    const after = Number(url.searchParams.get('after') ?? -1);
    const commands = tvCall ? sess.commands.filter((c) => c.seq > (Number.isFinite(after) ? after : -1)) : [];
    return json({ ok: true, tv: id, paired: Boolean(sess.userId), user: userOf(sess), seq: sess.seq, commands, playing: view(sess), now: Date.now() });
  }

  // ---- The phone commands the TV it claimed.
  if (path === '/api/tv/command' && method === 'POST') {
    if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    const p = await personOf(request, db);
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const b = await request.json().catch(() => null) as { tv?: unknown; kind?: unknown; page?: unknown } | null;
    const id = typeof b?.tv === 'string' ? b.tv : '', kind = typeof b?.kind === 'string' ? b.kind : '';
    if (!TV_ID.test(id)) return json({ error: 'NOT_FOUND' }, 404);
    if (!(TV_KINDS as readonly string[]).includes(kind)) return json({ error: 'BAD_COMMAND' }, 400);
    const sess = await held<TvSess>(db, sessKey(id));
    if (!sess || sess.userId !== p.id) return json({ error: 'NOT_FOUND' }, 404);
    let page: string | undefined;
    if (kind === 'openPage') {
      page = typeof b?.page === 'string' ? b.page : '';
      if (!PAGE_ID.test(page)) return json({ error: 'BAD_PAGE' }, 400);
      const row = await rowOf(db, page, placeOf(env));
      if (!row || !(await canSee(env as LinkEnv & { DB: D1Database }, row, p.id, null))) return json({ error: 'NOT_FOUND' }, 404);
    }
    const cmd: TvCommand = { seq: sess.seq + 1, kind: kind as TvKind, ...(page ? { page } : {}), at: Date.now() };
    const commands = [...sess.commands, cmd].slice(-TV_COMMANDS_KEPT);
    const next: TvSess = { ...sess, seq: cmd.seq, commands };
    await save(db, id, next);
    return json({ ok: true, seq: cmd.seq });
  }

  // ---- The TV says what it is playing (its bearer token), so the phone sees it and a new revision is noticed.
  if (path === '/api/tv/playing' && method === 'POST') {
    const call = await tvOf(request, env);
    if (!call) return json({ error: 'TV_TOKEN' }, 401);
    const b = await request.json().catch(() => null) as { pageId?: unknown; paused?: unknown } | null;
    const pageId = typeof b?.pageId === 'string' ? b.pageId : '';
    if (!PAGE_ID.test(pageId)) return json({ error: 'BAD_PAGE' }, 400);
    const row = await rowOf(db, pageId, placeOf(env));
    if (!row || !(await canSee(env as LinkEnv & { DB: D1Database }, row, call.sess.userId, null))) return json({ error: 'NOT_FOUND' }, 404);
    const { rev } = await revOf(env, pageId), at = Date.now();
    const playing: TvPlaying = { id: pageId, title: row.title, at, paused: Boolean(b?.paused), rev };
    await save(db, call.tv, { ...call.sess, playing });
    return json({ ok: true, playing: view({ ...call.sess, playing }) });
  }

  // ---- The feeds the TV lists: the public Lounge, and Mine for a paired TV's person alone.
  if (path === '/api/tv/feed' && method === 'GET') {
    const tab = url.searchParams.get('tab') === 'mine' ? 'mine' : 'lounge', place = placeOf(env);
    if (tab === 'mine') {
      const call = await tvOf(request, env), p = call ? null : await personOf(request, db);
      const person = call?.sess.userId ?? p?.id ?? null;
      if (!person) return json({ error: call || p ? 'UNPAIRED' : 'SIGN_IN' }, call || p ? 403 : 401);
      const pages = await ownPages(db, person, place);
      // A work of Mine that is not in the Lounge keeps its files under its own files key (src/page/link.ts filesKey): the set
      // has no cookie, so its cover carries that key, as the page's own files already do. A Lounge work's cover is anyone's.
      const ids = pages.map((x) => x.id).filter((id) => /^pg_/.test(id)), gens = new Map<string, number>();
      for (let i = 0; i < ids.length; i += 90) {
        const part = ids.slice(i, i + 90);
        for (const r of (await db.prepare(`SELECT id, link_gen FROM pages WHERE id IN (${part.map(() => '?').join(',')})`).bind(...part).all<{ id: string; link_gen: number }>()).results) gens.set(r.id, r.link_gen);
      }
      const keyed = await Promise.all(pages.map(async (x) => {
        if (!x.cover || x.lounge || !/^pg_/.test(x.id)) return x.cover ? { cover: x.cover } : {};
        const fk = await filesKey(env, x.id, gens.get(x.id) ?? 1), head = `/play/${x.id}/assets/`;
        return { cover: fk && x.cover.startsWith(head) ? `/play/${x.id}/~${fk}/assets/${x.cover.slice(head.length)}` : x.cover };
      }));
      return json({ pages: pages.map((x, i) => ({ id: x.id, title: x.title, tiffin: x.tiffin, color: x.color, ...keyed[i] })) });
    }
    const pages = await loungePages(db, place, loungeSince(env), 36);
    return json({ pages });
  }

  return json({ error: 'NOT_FOUND' }, 404);
}

/*
 * The local packaged TV (tv/tizen/.wgt, loaded from file://) asks this origin from a null origin. Only these addresses
 * answer it, and only without cookies: a TV there carries its own bearer token, and a null origin is never handed the
 * person's session (no access-control-allow-credentials). Any other origin, or an address not of these, is answered as
 * before.
 */
const OPEN_TO_TV = [/^\/api\/tv\//, /^\/api\/feed$/, /^\/api\/pages\//, /^\/api\/hear(?:\/|$)/];
const tvOrigin = (request: Request): string | null => {
  const o = request.headers.get('origin');
  return o === 'null' || (typeof o === 'string' && o.startsWith('file://')) ? o : null;
};
const CORS = { 'access-control-allow-headers': 'content-type, x-tiffin, authorization', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-max-age': '600' };
const cors = (origin: string): Record<string, string> => ({ 'access-control-allow-origin': origin, vary: 'Origin', ...CORS });

/** A packaged TV's preflight, before anyone is asked who they are; null for anything else. */
export function tvPreflight(request: Request): Response | null {
  if (request.method !== 'OPTIONS') return null;
  const origin = tvOrigin(request), path = new URL(request.url).pathname;
  if (!origin || !OPEN_TO_TV.some((r) => r.test(path))) return null;
  return new Response(null, { status: 204, headers: cors(origin) });
}

/** The answer as a packaged TV may read it (never with cookies, and never an answer that already names an origin). */
export function tvCors(request: Request, r: Response): Response {
  const origin = tvOrigin(request), path = new URL(request.url).pathname;
  if (!origin || !OPEN_TO_TV.some((x) => x.test(path)) || r.headers.has('access-control-allow-origin')) return r;
  const out = new Response(r.body, r);
  for (const [k, v] of Object.entries(cors(origin))) out.headers.set(k, v);
  return out;
}
