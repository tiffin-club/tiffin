import { deviceCookie, personOf } from '../account/auth.js';
import { askGithub, githubUrl, GithubSilent, type GithubApp, type GithubPerson, type GithubRepo } from '../account/github.js';
import { challengeOf, randomId } from '../account/google.js';
import { hold, take } from '../account/held.js';
import { shownName, shownPicture } from '../account/shown.js';
import { sourceKey } from './opensource.js';
import { repoName, repoOf } from './repo.js';
import { LISTED } from './report.js';

/*
 * A library's steward (CONTEXT.md): somebody in tiffin whom GitHub says runs the open source project that works stand on. They say
 * so themselves, signed in, and GitHub is asked once, there and then (src/account/github.ts). It is said of the person, beside
 * their name; it does not make the project's works, or what tiffin says of it, the project's own.
 *
 *   POST /api/library/steward {url}            → {go}: where on GitHub they say who they are
 *   POST /api/library/steward {url, on: false} → they are it no more
 *   POST /api/library/steward {url, words}     → what they say of it, on its page
 *   GET  /auth/github/callback                 → the app, ?steward=ok or why not, &of=owner/name
 *
 * With no GitHub app set (GH_OAUTH_CLIENT_ID, GH_OAUTH_CLIENT_SECRET) there are no such addresses.
 */
export interface StewardEnv { DB?: D1Database; APP_ORIGIN?: string; GH_OAUTH_CLIENT_ID?: string; GH_OAUTH_CLIENT_SECRET?: string }

/** Nobody is asked again sooner, and nobody stands longer without being: what they were to it then may have ended. */
export const STEWARD_MS = 90 * 86_400_000;
const ASK_S = 600;
/** Repositories of many people's projects: whoever keeps one did not make what is in it. */
const COLLECTIONS: ReadonlySet<string> = new Set(['https://github.com/google/fonts']);

export type Role = 'owner' | 'admin' | 'maintain';
export type No = 'NOT_PUBLIC' | 'COLLECTION' | 'NOT_STEWARD' | 'CANNOT_TELL';
/** What somebody is to a repository, or why they are not its steward. To push to it is not to run it. */
export function roleOf(who: GithubPerson, repo: GithubRepo | null): { role: Role } | { no: No } {
  if (!repo?.open) return { no: 'NOT_PUBLIC' };
  if (COLLECTIONS.has(sourceKey(repo.url))) return { no: 'COLLECTION' };
  if (repo.owner.id === who.id) return { role: 'owner' };
  // A person's own repository has one admin, its owner.
  if (!repo.owner.org) return { no: 'NOT_STEWARD' };
  if (!repo.mine) return { no: 'CANNOT_TELL' };
  return repo.mine.admin ? { role: 'admin' } : repo.mine.maintain ? { role: 'maintain' } : { no: 'NOT_STEWARD' };
}

export interface Steward { name: string; picture: string; github: string; /** The latest work of theirs in the Lounge: their page is asked by it. */ page?: string; /** What they say of it. */ words?: string; /** It is the asker. */ me?: true }
/** As long as an editor's line under a cover. */
export const WORDS_MAX = 120;
/** Who stands as a project's stewards now, the first first; what is shown of them is what they show, and their name on GitHub. */
export async function stewardsOf(db: D1Database, url: string, place = '', since = 0, now = Date.now(), asker: string | null = null): Promise<Steward[]> {
  return (await db.prepare(`SELECT ${shownName('a')} AS name, ${shownPicture('a')} AS picture, s.login AS github, s.words, a.id AS id, (SELECT p.id FROM pages p WHERE p.made_by = a.id AND ${LISTED} ORDER BY p.lounge_at DESC LIMIT 1) AS page FROM library_stewards s JOIN people a ON a.id = s.person_id WHERE s.url = ? AND s.until > ? ORDER BY s.at, s.github_id`)
    .bind(since, place, sourceKey(url), now).all<Omit<Steward, 'page'> & { id: string; page: string | null }>()).results.map(({ id, page, words, ...s }) => ({ ...s, ...(page ? { page } : {}), ...(words ? { words } : {}), ...(id === asker ? { me: true as const } : {}) }));
}

const json = (body: unknown, status = 200, cookies: string[] = []): Response => {
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(JSON.stringify(body), { status, headers: h });
};
/** Whether anybody can be asked of here: with no GitHub app set, nothing offers it. */
export const stewardsAsked = (env: StewardEnv): boolean => appOf(env) !== null;
const appOf = (env: StewardEnv): GithubApp | null => (env.GH_OAUTH_CLIENT_ID && env.GH_OAUTH_CLIENT_SECRET ? { id: env.GH_OAUTH_CLIENT_ID, secret: env.GH_OAUTH_CLIENT_SECRET, redirectUri: (env.APP_ORIGIN ?? '') + '/auth/github/callback' } : null);
/** One who went to GitHub: who they are here, in which browser, and of which project. */
interface Asked { person: string; device: string; url: string; verifier: string }

/** Answers the addresses above; null for anything else. */
export async function stewards(request: Request, env: StewardEnv, now = Date.now()): Promise<Response | null> {
  const at = new URL(request.url), app = appOf(env), db = env.DB;
  if (!app || !db) return null;
  if (at.pathname === '/api/library/steward' && request.method === 'POST') {
    // Asked by the app alone, never by a link: GitHub may send somebody straight back, and their name would stand here unasked.
    if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    const person = await personOf(request, db);
    if (!person) return json({ error: 'SIGN_IN' }, 401);
    const b = await request.json().catch(() => null) as { url?: unknown; on?: unknown; words?: unknown } | null, url = repoOf(b?.url);
    if (!url) return json({ error: 'BAD_REPO' }, 400);
    if (typeof b?.words === 'string') {
      const words = b.words.replace(/\s+/g, ' ').trim().slice(0, WORDS_MAX);
      const r = await db.prepare('UPDATE library_stewards SET words = ?1 WHERE person_id = ?2 AND until > ?4 AND repo_id IN (SELECT repo_id FROM library_stewards WHERE person_id = ?2 AND url = ?3)').bind(words, person.id, sourceKey(url), now).run();
      return r.meta.changes ? json({ words }) : json({ error: 'NOT_STEWARD' }, 403);
    }
    if (b?.on === false) {
      // By the repository's number: it may stand under two addresses, the one it had and the one it has.
      await db.prepare('DELETE FROM library_stewards WHERE person_id = ?1 AND repo_id IN (SELECT repo_id FROM library_stewards WHERE person_id = ?1 AND url = ?2)').bind(person.id, sourceKey(url)).run();
      return json({ ok: true });
    }
    const { device, set } = deviceCookie(request), state = randomId(24), verifier = randomId(48);
    await hold(db, 'steward:' + state, { person: person.id, device, url, verifier } satisfies Asked, ASK_S, now);
    return json({ go: githubUrl(app, state, await challengeOf(verifier)) }, 200, set);
  }
  if (at.pathname === '/auth/github/callback' && request.method === 'GET') {
    const asked = await take<Asked>(db, 'steward:' + (at.searchParams.get('state') ?? ''), now);
    const back = (said: string): Response => new Response(null, { status: 302, headers: { location: `${env.APP_ORIGIN ?? ''}/?${new URLSearchParams({ steward: said, ...(asked ? { of: repoName(asked.url) } : {}) })}`, 'cache-control': 'no-store' } });
    // It ends in the browser that began it and for the person who did: handed to somebody else, it makes them nothing.
    if (!asked || asked.device !== deviceCookie(request).device || (await personOf(request, db))?.id !== asked.person) return back('STATE_INVALID');
    const code = at.searchParams.get('code');
    if (at.searchParams.get('error') || !code) return back('ACCESS_DENIED');
    try {
      const { person, repo } = await askGithub(app, code, asked.verifier, asked.url), is = roleOf(person, repo);
      if ('no' in is) {
        // What they were to it has ended, where it is they who stood. Where GitHub does not tell, it is not known to have.
        if (is.no !== 'CANNOT_TELL') await db.prepare('DELETE FROM library_stewards WHERE url = ? AND person_id = ? AND github_id = ?').bind(sourceKey(asked.url), asked.person, person.id).run();
        return back(is.no);
      }
      await stand(db, asked, person, repo!, is.role, now);
      return back('ok');
    } catch (e) {
      if (!(e instanceof GithubSilent)) throw e;
      return back('NO_ANSWER');
    }
  }
  return null;
}

/** They stand as its steward, at the address they asked of and at the one GitHub has it at now. Whoever stood there for another repository, that had the address before, does no more. */
async function stand(db: D1Database, asked: Asked, who: GithubPerson, repo: GithubRepo, role: Role, now: number): Promise<void> {
  await db.batch([...new Set([sourceKey(asked.url), sourceKey(repo.url)])].flatMap((url) => [
    db.prepare('DELETE FROM library_stewards WHERE url = ? AND repo_id <> ?').bind(url, repo.id),
    db.prepare('INSERT INTO library_stewards (url, person_id, repo_id, owner_id, github_id, login, role, at, until) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (url, person_id) DO UPDATE SET owner_id = excluded.owner_id, github_id = excluded.github_id, login = excluded.login, role = excluded.role, until = excluded.until')
      .bind(url, asked.person, repo.id, repo.owner.id, who.id, who.login, role, now, now + STEWARD_MS),
  ]));
}
