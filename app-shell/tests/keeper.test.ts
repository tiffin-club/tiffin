import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { KEPT_MS, asksGitHub, keepers } from '../src/page/keeper.js';
import { builtWith } from '../src/page/maker.js';
import { d1 } from './d1.js';

/*
 * An open source project's keeper: whoever GitHub says administers or maintains it, by their own press. GitHub here is a
 * stand-in that answers as its REST docs say (repos/get: permissions); tests/keeper.live.mjs asks the real one.
 */
const O = 'https://t.test', URL_ = 'https://github.com/loomlab/Loom', sha = (t: string): string => createHash('sha256').update(t).digest('hex');
type Repo = { status?: number; permissions?: object; private?: boolean };
function world(repo: Repo = { permissions: { admin: true, maintain: true, push: true, pull: true } }) {
  const { db, raw } = d1(), asked: { url: string; init?: RequestInit }[] = [], env = { DB: db, APP_ORIGIN: O, GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 'secret' };
  for (const p of ['mina', 'theo']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(sha(p.padEnd(32, 'x')), p, Date.now() + 1e9);
  }
  const at = { repo, down: false };
  const get = async (url: string, init?: RequestInit): Promise<Response> => {
    asked.push({ url, ...(init ? { init } : {}) }); if (at.down) return new Response('<h1>Unicorn</h1>', { status: 503 }); if (url.endsWith('/access_token')) return Response.json({ access_token: 'gho_x', scope: '' });
    if (url.endsWith('/user')) return Response.json({ id: 7, login: 'mina-gh' });
    return Response.json({ id: 42, private: false, ...at.repo }, { status: at.repo.status ?? 200 });
  };
  const call = async (who: string | null, path: string, body?: object): Promise<Response> => (await keepers(new Request(O + path, { method: body ? 'POST' : 'GET', redirect: 'manual', headers: { ...(who ? { cookie: `tf_sess=${who.padEnd(32, 'x')}; __Host-tf_sess=${who.padEnd(32, 'x')}` } : {}), 'x-tiffin': '1' }, ...(body ? { body: JSON.stringify(body) } : {}) }), env, get))!;
  /** Begins as one, comes back from GitHub as another (or the same), and says how it went. */
  const shows = async (who: string, back = who, more = '&code=c'): Promise<string> => { const s = new URL((await call(who, '/auth/github/start?url=' + encodeURIComponent(URL_))).headers.get('location')!).searchParams.get('state'), r = await call(back, `/auth/github/callback?state=${s}${more}`); return r.status === 302 ? new URL(r.headers.get('location')!).searchParams.get('kept')! : (await r.json() as { error: string }).error; };
  const work = (id: string, by: string, likes = 0): void => { raw.prepare("INSERT OR IGNORE INTO tracks (id, person_id, subject, key, made_at, asked_at) VALUES (?, ?, 's', 's', 0, 0)").run('tr_' + by, by); raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, lounge_at) VALUES (?, ?, ?, ?, '#000000', ?, ?, ?)").run(id, 'tr_' + by, by, id, Number(id.at(-1)), 0, Number(id.at(-1))); raw.prepare("INSERT INTO page_open_sources (page_id, url, name, pos, at) VALUES (?, ?, 'Loom', 0, 0)").run(id, URL_.toLowerCase()); for (let i = 0; i < likes; i++) { raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, '', '', 0)").run(id + i, id + i); raw.prepare("INSERT INTO marks (page_id, person_id, kind, at) VALUES (?, ?, 'like', 0)").run(id, id + i); } };
  return { db, raw, at, asked, call, shows, work, built: (who: string | null = null) => builtWith(db, URL_, '', 0, who) };
}

describe('who keeps an open source project', () => {
  it('sends them to GitHub with no scope, a state and a challenge, and reads that one repository as them', async () => {
    const w = world(), go = new URL((await w.call('mina', '/auth/github/start?url=' + encodeURIComponent(URL_))).headers.get('location')!);
    expect([go.origin + go.pathname, go.searchParams.get('scope'), go.searchParams.get('code_challenge_method'), go.searchParams.get('redirect_uri')]).toEqual(['https://github.com/login/oauth/authorize', null, 'S256', O + '/auth/github/callback']);
    expect(await w.shows('mina')).toBe('ok');
    expect(w.asked.map((x) => x.url)).toEqual(['https://github.com/login/oauth/access_token', 'https://api.github.com/user', 'https://api.github.com/repos/loomlab/Loom']);
    expect((await w.built('mina')).keeper).toEqual({ name: 'mina', picture: '', github: 'mina-gh', own: true }); expect((await w.built()).keeper).not.toHaveProperty('own');
    expect(JSON.stringify(w.raw.prepare('SELECT * FROM open_source_keepers').all()) + JSON.stringify(w.raw.prepare('SELECT * FROM held').all())).not.toContain('gho_x');
  });
  it('maintain is enough; push is not, nor a private or missing repository, nor GitHub down', async () => {
    for (const [repo, said] of [[{ permissions: { admin: false, maintain: true } }, 'ok'], [{ permissions: { admin: false, maintain: false, push: true } }, 'NOT_KEEPER'], [{}, 'NOT_KEEPER'], [{ status: 404 }, 'NO_REPO'], [{ private: true, permissions: { admin: true } }, 'NO_REPO'], [{ status: 503 }, 'GITHUB_DOWN']] as const) {
      const w = world(repo); expect(await w.shows('mina'), JSON.stringify(repo)).toBe(said); expect(Boolean((await w.built()).keeper)).toBe(said === 'ok');
    }
  });
  it('a way back handed to somebody else, used twice, or cancelled makes nobody a keeper', async () => {
    const w = world(); expect(await w.shows('mina', 'theo')).toBe('STATE_INVALID'); expect(await w.shows('mina', 'mina', '&error=access_denied')).toBe('CANCELLED'); expect((await w.built()).keeper).toBeUndefined();
    expect((await w.call('mina', '/auth/github/callback?state=none&code=c')).status).toBe(400); expect((await w.call(null, '/auth/github/start?url=' + encodeURIComponent(URL_))).headers.get('location')).toContain('kept=SIGN_IN');
  });
  it('their words stand by them, are theirs to change, and go with the mark', async () => {
    const w = world(), says = (who: string | null, s: unknown) => w.call(who, '/api/built/says', { url: URL_, says: s }).then((r) => r.status);
    expect(await says('mina', 'x')).toBe(403); await w.shows('mina'); expect([await says(null, 'x'), await says('theo', 'x'), await says('mina', 'a'.repeat(201)), await says('mina', ' Cloth and waves\nfrom one thread. ')]).toEqual([401, 403, 400, 200]);
    expect((await w.built()).keeper?.says).toBe('Cloth and waves from one thread.');
    // GitHub's word is 90 days old: nothing of theirs is shown till they are asked again, and then what they said is there.
    w.raw.prepare('UPDATE open_source_keepers SET asked_at = ?').run(Date.now() - KEPT_MS - 1); expect((await w.built()).keeper).toBeUndefined(); expect(await says('mina', 'y')).toBe(403);
    expect(await w.shows('mina')).toBe('ok'); expect((await w.built()).keeper?.says).toBe('Cloth and waves from one thread.');
    // GitHub answers with a page of its own for being down: said, and what stood before stays.
    w.at.down = true; expect(await w.shows('mina')).toBe('GITHUB_DOWN'); expect((await w.built()).keeper?.says).toBe('Cloth and waves from one thread.'); w.at.down = false;
    // Asked again, and no longer one: it goes at once.
    w.at.repo = { permissions: { admin: false } }; expect(await w.shows('mina')).toBe('NOT_KEEPER'); expect((await w.built()).keeper).toBeUndefined();
  });
  it('is one at a time: the next once the first is no longer fresh, without the first one\'s words', async () => {
    const w = world(); await w.shows('mina'); await w.call('mina', '/api/built/says', { url: URL_, says: 'Mine' }); expect(await w.shows('theo')).toBe('KEPT_ALREADY'); expect((await w.built()).keeper?.name).toBe('mina');
    w.raw.prepare('UPDATE open_source_keepers SET asked_at = 0').run(); expect(await w.shows('theo')).toBe('ok'); expect((await w.built()).keeper).toEqual({ name: 'theo', picture: '', github: 'mina-gh' });
  });
  it('leads with the most loved work, and with the keeper\'s own once there is a keeper', async () => {
    const w = world(); expect((await w.built()).lead).toBeUndefined(); w.work('pg_a1', 'theo', 1); w.work('pg_b2', 'theo', 3); w.work('pg_c3', 'mina'); expect((await w.built()).lead).toBe('pg_b2'); await w.shows('mina'); expect((await w.built()).lead).toBe('pg_c3');
  });
  it('is asked in the shape GitHub answers', async () => {
    expect(await asksGitHub('k', URL_, async (u) => Response.json(u.endsWith('/user') ? { id: 1, login: 'a' } : { id: 2, private: false, permissions: { admin: false, maintain: true, push: true, triage: true, pull: true } }))).toEqual({ id: 1, login: 'a', repo: 2 });
  });
});
