import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { profile } from '../src/account/profile.js';
import { marks } from '../src/marks/marks.js';
import { stores } from '../src/store/routes.js';
import { d1 } from './d1.js';

const ORIGIN = 'https://staging.tiffin.club';
const bucket = () => {
  const kept = new Map<string, Uint8Array>();
  return { kept, r2: { put: async (k: string, v: ArrayBuffer) => { kept.set(k, new Uint8Array(v)); return {}; }, get: async (k: string) => (kept.has(k) ? { body: kept.get(k), httpMetadata: { contentType: 'image/jpeg' } } : null), delete: async (k: string | string[]) => { for (const x of [k].flat()) kept.delete(x); }, list: async ({ prefix }: { prefix: string }) => ({ objects: [...kept.keys()].filter((x) => x.startsWith(prefix)).map((key) => ({ key })), truncated: false }) } as unknown as R2Bucket };
};

/** A person through the test sign-in, then every route the app asks, with their cookies. */
async function person() {
  const { db, raw } = d1(), { r2, kept } = bucket();
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' }, jar = new Map<string, string>();
  const go = async (path: string, body?: unknown, type = 'application/json'): Promise<Response> => {
    const init: RequestInit = { method: body === undefined ? 'GET' : 'POST', headers: { 'x-tiffin': '1', 'content-type': type, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } };
    if (body !== undefined) init.body = body instanceof Uint8Array ? body : JSON.stringify(body);
    const req = new Request(ORIGIN + path, init);
    const r = (await account(req, env)) ?? (await profile(req, env)) ?? (await marks(req, env)) ?? (await stores(req, env, [{ id: 'weather', title: 'Seoul', tiffin: 'Weather', color: '#000', likes: 0 }]))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me'); await go('/auth/test', {}); await go('/api/age', { year: 1990 }); await go('/api/join', {});
  const me = async () => ((await (await go('/api/me')).json()) as { person: { name: string; googleName: string; picture: string } | null }).person;
  return { go, me, raw, kept };
}
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);

describe('a person\'s profile', () => {
  it('the name shown can be changed, and cleared back to the one from Google', async () => {
    const { go, me } = await person();
    const google = (await me())!.name;
    expect((await go('/api/name', { name: '  Kiwon  ' })).status).toBe(200);
    expect(await me()).toMatchObject({ name: 'Kiwon', googleName: google });
    expect((await go('/api/name', { name: 'x'.repeat(41) })).status).toBe(400);
    await go('/api/name', { name: '' });
    expect((await me())!.name).toBe(google);
  });
  it('a photo they give is kept and served from tiffin; removed, none is shown', async () => {
    const { go, me, kept } = await person();
    expect((await go('/api/photo', JPEG, 'image/jpeg')).status).toBe(200);
    const pic = (await me())!.picture;
    expect(pic).toMatch(/^\/photo\/[A-Za-z0-9_-]{16,}$/);
    expect(kept.size).toBe(1);
    const served = await go(pic);
    expect(served.headers.get('content-type')).toBe('image/jpeg');
    expect(new Uint8Array(await served.arrayBuffer())).toEqual(JPEG);
    expect((await go('/api/photo', new Uint8Array([1, 2, 3]), 'image/jpeg')).status).toBe(400); // not a JPEG
    expect((await go('/api/photo', new Uint8Array(400_001).fill(0xff), 'image/jpeg')).status).toBe(413);
    await go('/api/photo/remove', {});
    expect((await me())!.picture).toBe('');
    expect(kept.size).toBe(0);
    expect((await go(pic)).status).toBe(404);
  });
  it('their own tiffins are listed, and Liked and Favorites open as pages', async () => {
    const { go, raw } = await person();
    const id = (raw.prepare('SELECT id FROM people').get() as { id: string }).id;
    raw.prepare("INSERT INTO tiffins (id, origin, name, made_by, data, made_at) VALUES ('yarn-a', 'https://m.yarn-a.com', 'YARN-A', ?, '{\"host\":\"m.yarn-a.com\",\"mark\":\"YARN-A\",\"pieces\":[\"Mohair\"]}', 1)").run(id);
    expect(await (await go('/api/mine')).json()).toEqual({ tiffins: [{ id: 'yarn-a', name: 'YARN-A', pages: 2 }] });
    await go('/api/mark', { page: 't-yarn-a.1', kind: 'favorite', on: true });
    await go('/api/mark', { page: 'weather', kind: 'like', on: true });
    const tab = async (t: string) => ((await (await go('/api/feed?tab=' + t)).json()) as { pages: { id: string }[] }).pages.map((p) => p.id);
    expect(await tab('favorite')).toEqual(['t-yarn-a.1']);
    expect(await tab('like')).toEqual(['weather']);
  });
  it('deleting their data takes the person, their marks, sign-ins, photo, tiffins kept for them and the pages in them; store tiffins they made stay, held by no one', async () => {
    const { go, me, raw, kept } = await person();
    await go('/api/photo', JPEG, 'image/jpeg');
    const id = (raw.prepare('SELECT id FROM people').get() as { id: string }).id;
    raw.prepare("INSERT INTO tracks (id, person_id, key, subject, field, cadence, made_at, asked_at) VALUES ('tr_a', ?, 'watches', 'Watches', 'luxury', 'weekly', 1, 1)").run(id);
    raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES ('pg_a', 'tr_a', ?, 'A', 1, 1)").run(id);
    raw.prepare("INSERT INTO page_state (page_id, person_id, state, updated_at) VALUES ('pg_a', ?, '{}', 1)").run(id);
    raw.prepare("INSERT INTO page_seen (page_id, person_id, items, at) VALUES ('pg_a', ?, '[]', 1)").run(id);
    raw.prepare("INSERT INTO alignment (track_id, who, text, made_at) VALUES ('tr_a', 'person', 'more', 1)").run();
    kept.set('pages/pg_a/index.html', new Uint8Array([1])); kept.set('pages/pg_a/data.json', new Uint8Array([2]));
    raw.prepare("INSERT INTO tiffins (id, origin, name, made_by, data, made_at) VALUES ('yarn-a', 'o', 'YARN-A', ?, '{}', 1)").run(id);
    // Their datasets, rows and all (P1-1).
    raw.prepare("INSERT INTO datasets (id, person_id, name, created_at, updated_at) VALUES ('ds_a', ?, 'scores', 0, 0)").run(id);
    raw.prepare("INSERT INTO dataset_rows (dataset_id, row_key, data_json, updated_at) VALUES ('ds_a', 'a', '1', 0)").run();
    raw.prepare("INSERT INTO hooks (id, person_id, name, kind, dataset_id, source_url, pick_json, into_json, created_at) VALUES ('hk_a', ?, 'feed', 'schedule', 'ds_a', 'https://x.org', '[]', '{}', 0)").run(id);
    raw.prepare("INSERT INTO hook_runs (hook_id, status, at) VALUES ('hk_a', 'changed', 0)").run();
    await go('/api/mark', { page: 'weather', kind: 'like', on: true });
    // Not while a person is still to decide whether a page of theirs endangers a child.
    raw.prepare("INSERT INTO page_reports (page_id, reporter, reason, at) VALUES ('pg_a', 'someone', 'child', 5)").run();
    expect((await go('/api/delete', {})).status).toBe(409);
    expect(kept.has('pages/pg_a/index.html')).toBe(true);
    raw.prepare("INSERT INTO page_decisions (page_id, decision, reason, by, at) VALUES ('pg_a', 'keep', 'fine', 'desk', 6)").run();
    expect((await go('/api/delete', {})).status).toBe(200);
    expect(await me()).toBeNull();
    for (const t of ['people', 'sessions', 'marks', 'tracks', 'pages', 'page_state', 'page_seen', 'alignment', 'datasets', 'dataset_rows', 'hooks', 'hook_runs']) expect((raw.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n).toBe(0);
    expect((raw.prepare('SELECT made_by FROM tiffins').get() as { made_by: string | null }).made_by).toBeNull();
    expect(kept.size).toBe(0);
    expect((await go('/api/delete', {})).status).toBe(401);
  });
});
