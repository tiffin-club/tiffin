import { personOf } from '../account/auth.js';
import { challengeOf, randomId } from '../account/google.js';
import { hold, take } from '../account/held.js';
import { shownName, shownPicture } from '../account/shown.js';
import type { Fetch } from '../track/sources.js';
import { sourceKey } from './opensource.js';
import { repoOf } from './repo.js';

/*
 * Who keeps an open source project (its channel, /api/built): a person of tiffin whom GitHub says administers or maintains the
 * repository. Asked once, by their own press: GitHub signs them in, tiffin reads that one repository as them, and lets the key go.
 * It stands for KEPT_MS; past it the mark, the face and the words are not shown until they are asked again.
 */
export interface KeeperEnv { DB?: D1Database; APP_ORIGIN?: string; GITHUB_CLIENT_ID?: string; GITHUB_CLIENT_SECRET?: string }
export const KEPT_MS = 90 * 86_400_000, SAYS_MAX = 200, STATE_S = 10 * 60;
export interface Keeper { name: string; picture: string; /** Their name on GitHub. */ github: string; says?: string; /** The person asking is this keeper. */ own?: true }
interface Going { verifier: string; url: string; person: string }
const GH = { accept: 'application/vnd.github+json', 'user-agent': 'tiffin', 'x-github-api-version': '2022-11-28' };

/** Its keeper, where GitHub said so lately enough. */
export async function keeperOf(db: D1Database, url: string, asker: string | null, now = Date.now()): Promise<{ person: string; told: Keeper } | null> {
  const r = await db.prepare(`SELECT k.person_id, k.login, k.says, ${shownName('a')} AS name, ${shownPicture('a')} AS picture FROM open_source_keepers k JOIN people a ON a.id = k.person_id WHERE k.url = ? AND k.asked_at > ?`)
    .bind(sourceKey(url), now - KEPT_MS).first<{ person_id: string; login: string; says: string | null; name: string; picture: string }>();
  return r && { person: r.person_id, told: { name: r.name, picture: r.picture, github: r.login, ...(r.says ? { says: r.says } : {}), ...(r.person_id === asker ? { own: true as const } : {}) } };
}

/** GitHub is asked, as the person, of one repository: whose it is by its number, who they are, and whether they administer or maintain it. */
export async function asksGitHub(key: string, url: string, get: Fetch): Promise<{ id: number; login: string; repo: number } | 'NOT_KEEPER' | 'NO_REPO' | 'GITHUB_DOWN'> {
  const at = (path: string): Promise<Response> => get('https://api.github.com' + path, { headers: { ...GH, authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(8000) });
  const [who, repo] = await Promise.all([at('/user'), at('/repos/' + url.slice('https://github.com/'.length))]).catch(() => [null, null]);
  if (repo?.status === 404) return 'NO_REPO';
  if (!who?.ok || !repo?.ok) return 'GITHUB_DOWN';
  const p = await who.json() as { id: number; login: string }, r = await repo.json() as { id: number; private?: boolean; permissions?: { admin?: boolean; maintain?: boolean } };
  if (r.private) return 'NO_REPO';
  return r.permissions?.admin || r.permissions?.maintain ? { id: p.id, login: p.login, repo: r.id } : 'NOT_KEEPER';
}

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** /auth/github/start, its callback, and what the keeper says. Null for anything else. */
export async function keepers(request: Request, env: KeeperEnv, get: Fetch = fetch): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname, db = env.DB;
  if (!db || !['/auth/github/start', '/auth/github/callback', '/api/built/says'].includes(path)) return null;
  const origin = env.APP_ORIGIN ?? url.origin, back = `${origin}/auth/github/callback`;
  /** Back to the channel, with how it went. */
  const to = (of: string, said: string): Response => new Response(null, { status: 302, headers: { location: `${origin}/?built=${encodeURIComponent(of)}&kept=${said}`, 'cache-control': 'no-store' } });
  const p = await personOf(request, db);

  if (path === '/api/built/says' && request.method === 'POST') {
    if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const b = await request.json().catch(() => null) as { url?: unknown; says?: unknown } | null, of = repoOf(b?.url), says = typeof b?.says === 'string' ? b.says.replace(/\s+/g, ' ').trim() : null;
    if (!of || says === null || [...says].length > SAYS_MAX) return json({ error: 'BAD_WORDS' }, 400);
    const r = await db.prepare('UPDATE open_source_keepers SET says = ? WHERE url = ? AND person_id = ? AND asked_at > ?').bind(says || null, sourceKey(of), p.id, Date.now() - KEPT_MS).run();
    return r.meta.changes ? json({ ok: true, says: says || null }) : json({ error: 'NOT_KEEPER' }, 403);
  }
  if (request.method !== 'GET') return json({ error: 'NOT_FOUND' }, 404);
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return json({ error: 'NOT_HERE' }, 404);

  if (path === '/auth/github/start') {
    const of = repoOf(url.searchParams.get('url')); if (!of) return json({ error: 'BAD_URL' }, 400);
    if (!p) return to(of, 'SIGN_IN');
    const state = randomId(24), verifier = randomId(48); await hold(db, 'github:' + state, { verifier, url: of, person: p.id } satisfies Going, STATE_S);
    // No scope: what is public is all that is read.
    const go = new URL('https://github.com/login/oauth/authorize'); go.search = new URLSearchParams({ client_id: env.GITHUB_CLIENT_ID, redirect_uri: back, state, code_challenge: await challengeOf(verifier), code_challenge_method: 'S256' }).toString();
    return new Response(null, { status: 302, headers: { location: go.href, 'cache-control': 'no-store' } });
  }

  const g = await take<Going>(db, 'github:' + (url.searchParams.get('state') ?? ''));
  // It finishes only for the person who began it: a callback handed to somebody else shows nobody as a keeper.
  if (!g || g.person !== p?.id) return json({ error: 'STATE_INVALID' }, 400);
  if (url.searchParams.get('error')) return to(g.url, 'CANCELLED');
  const t = await get('https://github.com/login/oauth/access_token', { method: 'POST', headers: { accept: 'application/json', 'user-agent': 'tiffin', 'content-type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code: url.searchParams.get('code') ?? '', redirect_uri: back, code_verifier: g.verifier }).toString() }).then((r) => r.json() as Promise<{ access_token?: string }>).catch(() => null);
  if (!t?.access_token) return to(g.url, 'GITHUB_DOWN');
  const said = await asksGitHub(t.access_token, g.url, get); if (typeof said === 'string') { if (said === 'NOT_KEEPER') await db.prepare('DELETE FROM open_source_keepers WHERE url = ? AND person_id = ?').bind(sourceKey(g.url), p.id).run(); return to(g.url, said); }
  // One keeper a project: whoever was shown first stays while GitHub's word of them is fresh.
  const now = Date.now(), r = await db.prepare(`INSERT INTO open_source_keepers (url, person_id, github_id, login, repo_id, at, asked_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
    ON CONFLICT (url) DO UPDATE SET says = CASE WHEN person_id = ?2 THEN says END, at = CASE WHEN person_id = ?2 THEN at ELSE ?6 END, person_id = ?2, github_id = ?3, login = ?4, repo_id = ?5, asked_at = ?6 WHERE person_id = ?2 OR asked_at <= ?7`)
    .bind(sourceKey(g.url), p.id, said.id, said.login, said.repo, now, now - KEPT_MS).run();
  return to(g.url, r.meta.changes ? 'ok' : 'KEPT_ALREADY');
}
