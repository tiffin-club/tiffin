import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { pages, publishPage } from '../src/page/bundle.js';
import { linkKey } from '../src/page/link.js';
import { stores } from '../src/store/routes.js';
import { d1 } from './d1.js';

/*
 * The upload pivot (D6): a view is the page played two seconds or more (the app tells it), once a person a day, never its
 * owner's own; someone signed out is one visitor by a cookie. Its owner alone sees views; saves, likes and files are anyone's.
 */
const ORIGIN = 'https://staging.tiffin.club', SECRET = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const HTML = '<!doctype html><html><head><title>t</title></head><body><h1>Banff</h1></body></html>';
function r2() {
  const kept = new Map<string, string>();
  return { put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : ''); return {}; }, get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)!, body: kept.get(k), size: kept.get(k)!.length } : null), head: async () => null, list: async () => ({ objects: [], truncated: false }), delete: async () => undefined } as unknown as R2Bucket;
}

async function world() {
  const shared = d1(), env = { DB: shared.db, R2: r2(), APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase', VAULT_SECRET: SECRET };
  const visitor = () => {
    const jar = new Map<string, string>();
    const go = async (path: string, init: { method?: string; body?: unknown; dest?: string } = {}): Promise<Response> => {
      const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
      if (init.method && init.method !== 'GET') headers.set('x-tiffin', '1');
      if (init.dest) headers.set('sec-fetch-dest', init.dest);
      const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}) });
      const r = (await account(req, env as never)) ?? (await pages(req, env)) ?? (await stores(req, env, []))!;
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
      return r;
    };
    const join = async () => { await go('/api/me'); await go('/auth/test', { method: 'POST' }); await go('/api/age', { method: 'POST', body: { year: 1990 } }); await go('/api/join', { method: 'POST', body: {} }); };
    return { go, join };
  };
  const owner = visitor(), stranger = visitor(), nobody = visitor();
  await owner.join();
  const person = (shared.raw.prepare('SELECT id FROM people').get() as { id: string }).id;
  await stranger.join();
  const [made] = await publishPage(env, person, { subject: 'Banff', title: 'Mine only', html: HTML });
  return { env, owner, stranger, nobody, id: (made as { id: string }).id, raw: shared.raw, db: shared.db };
}


type D = { views?: number; people?: number; byLink?: number; byLounge?: number; saved: number; likes: number; files: { n: number }; link?: { on: boolean } };
const details = async (go: (p: string) => Promise<Response>, path: string): Promise<D> => (await go(path)).json() as Promise<D>;

describe('views are counted once a person a day, and only its owner sees them', () => {
  it('counts a signed-out visitor and a signed-in person by the link, once a day each, and never the owner', async () => {
    const w = await world();
    const k = (await linkKey(w.env, w.id))!;
    // Without the key it plays for nobody, so it is seen by nobody.
    expect((await w.nobody.go(`/api/pages/${w.id}/view`, { method: 'POST', body: {} })).status).toBe(404);
    const first = await w.nobody.go(`/api/pages/${w.id}/view?k=${k}`, { method: 'POST', body: {} });
    expect(first.status).toBe(200);
    expect(first.headers.get('set-cookie')).toMatch(/^tf_v=[0-9a-f]{32}; Path=\/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax$/);
    await w.nobody.go(`/api/pages/${w.id}/view?k=${k}`, { method: 'POST', body: {} });
    await w.stranger.go(`/api/pages/${w.id}/view?k=${k}`, { method: 'POST', body: {} });
    await w.owner.go(`/api/pages/${w.id}/view`, { method: 'POST', body: {} });
    const mine = await details(w.owner.go, `/api/pages/${w.id}/details`);
    expect([mine.views, mine.people, mine.byLink, mine.byLounge, mine.link]).toEqual([2, 2, 2, 0, { on: true, key: k }]);
    // Anyone it plays for sees what is not the owner's alone.
    const theirs = await details(w.stranger.go, `/api/pages/${w.id}/details?k=${k}`);
    expect(theirs).toMatchObject({ saved: 0, likes: 0, comments: 0, files: { n: 0, bytes: 0 } }); // this R2 stand-in lists nothing
    expect(theirs.views).toBeUndefined();
    expect(theirs.link).toBeUndefined();
    expect((await w.nobody.go(`/api/pages/${w.id}/details`)).status).toBe(404);
  });

  it('a view from the Lounge is told apart from one by the link, and a deleted page takes its views with it', async () => {
    const w = await world();
    await w.owner.go(`/api/pages/${w.id}/lounge`, { method: 'POST', body: { on: true } });
    await w.stranger.go(`/api/pages/${w.id}/view`, { method: 'POST', body: {} });
    expect(await details(w.owner.go, `/api/pages/${w.id}/details`)).toMatchObject({ views: 1, byLink: 0, byLounge: 1 });
    await w.owner.go(`/api/pages/${w.id}`, { method: 'DELETE' });
    expect((w.raw.prepare('SELECT COUNT(*) AS n FROM page_views').get() as { n: number }).n).toBe(0);
  });
});

describe('the app counts a view and shows Details', () => {
  it('counts a page two seconds on stage, the same two seconds the server names', async () => {
    const { VIEWED_AFTER } = await import('../src/page/views.js');
    const { readFileSync } = await import('node:fs');
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toContain(`export const VIEWED_AFTER = ${VIEWED_AFTER};`);
    expect(app).toMatch(/if \(!page\?\.id\.startsWith\('pg_'\) \|\| floor === 'gallery'\) return;[\s\S]{0,200}setTimeout\(\(\) => \{ if \(!document\.hidden\) void api\.view\(id, key\); \}, VIEWED_AFTER\)/);
  });

  it('shows the owner views, people and the link; anyone else neither', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { createElement } = await import('react');
    const { DetailsView } = await import('../web/src/More.js');
    const base = { saved: 3, likes: 4, comments: 1, files: { n: 5, bytes: 18_432 }, by: { source: 'Claude Code', models: ['claude-x'] } };
    const owner = renderToStaticMarkup(createElement(DetailsView, { d: { ...base, views: 12, people: 9, byLink: 10, byLounge: 2, link: { on: true, key: 'g1.x' } }, onLink: () => undefined }));
    expect(owner).toMatch(/<b>12<\/b><span>Views<\/span>.*<b>9<\/b><span>People<\/span>.*<b>3<\/b><span>Saved<\/span>/);
    expect(owner).toContain('10 by link · 2 from the Lounge');
    expect(owner).toContain('Uploaded by Claude Code · claude-x');
    expect(owner).toContain('5 files · 18 KB');
    expect(owner).toMatch(/Stop link.*New link/);
    const other = renderToStaticMarkup(createElement(DetailsView, { d: base }));
    expect(other).not.toMatch(/Views|People|by link|Stop link|New link/);
    expect(other).toMatch(/<b>3<\/b><span>Saved<\/span>/);
  });
});
