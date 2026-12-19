import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { stores } from '../src/store/routes.js';
import { linkKey } from '../src/page/link.js';
import { d1 } from './d1.js';

/*
 * Owner 12-18 (VC Lounge, S2): every Lounge page (pg_) can be brought into Mine with one tap. It stands there as the
 * Lounge page itself, so a page kept up every day stays alive in Mine.
 */
const ORIGIN = 'https://app.test', SECRET = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));

async function person(shared = d1(), place?: string) {
  const env = { DB: shared.db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase', VAULT_SECRET: SECRET, ...(place ? { PLACE: place } : {}) };
  const jar = new Map<string, string>();
  const go = async (path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (init.method === 'POST') headers.set('x-tiffin', '1');
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body ? { body: JSON.stringify(init.body) } : {}) });
    const r = (await account(req, env as never)) ?? (await stores(req, env, [{ id: 'weather', title: 'House', tiffin: 'Weather', color: '#000', likes: 0 }]))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me');
  await go('/auth/test', { method: 'POST' });
  await go('/api/age', { method: 'POST', body: { year: 1990 } });
  await go('/api/join', { method: 'POST', body: {} });
  return { go, raw: shared.raw, shared };
}

/** A page someone else made, sent to the Lounge (or not). */
function made(raw: ReturnType<typeof d1>['raw'], id: string, subject: string, lounge: boolean, place = '') {
  raw.prepare("INSERT OR IGNORE INTO people (id, email, name, picture, created_at) VALUES ('g_maker', 'm@x', 'Maker', '', 0)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, 'g_maker', ?, ?, 0, 0)").run('tr_' + id, id, subject);
  raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, lounge_at, place) VALUES (?, ?, 'g_maker', ?, '#03060c', 1, 1, ?, ?)").run(id, 'tr_' + id, subject + ' page', lounge ? 1 : null, place);
}

const mine = async (p: { go: (path: string) => Promise<Response> }) => ((await (await p.go('/api/feed?tab=mine')).json()) as { pages: { id: string; tiffin: string; kept?: true }[] }).pages;

describe('Make it mine on a Lounge page', () => {
  it('puts the Lounge page itself in Mine, under Received, once however often it is tapped', async () => {
    const b = await person();
    made(b.raw, 'pg_artemis000001', 'Artemis', true);
    const r = await b.go('/api/fork', { method: 'POST', body: { id: 'pg_artemis000001' } });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ fork: { id: 'pg_artemis000001', name: 'Artemis' }, page: 'pg_artemis000001' });
    await b.go('/api/fork', { method: 'POST', body: { id: 'pg_artemis000001' } });
    expect((await mine(b)).map((p) => [p.id, p.tiffin, p.kept])).toEqual([['pg_artemis000001', 'Received', true]]);
  });

  it('takes only a page that is in the Lounge here, and leaves Mine when the page leaves the Lounge', async () => {
    const b = await person();
    made(b.raw, 'pg_private000001', 'Private', false);
    made(b.raw, 'pg_hermesonly001', 'Elsewhere', true, 'hermes');
    for (const id of ['pg_private000001', 'pg_hermesonly001', 'pg_nowhere000001']) expect([id, (await b.go('/api/fork', { method: 'POST', body: { id } })).status]).toEqual([id, 404]);
    made(b.raw, 'pg_moon00000001', 'Moon', true);
    await b.go('/api/fork', { method: 'POST', body: { id: 'pg_moon00000001' } });
    b.raw.prepare("UPDATE pages SET lounge_at = NULL WHERE id = 'pg_moon00000001'").run();
    expect(await mine(b)).toEqual([{ id: 'weather', title: 'House', tiffin: 'Weather', color: '#000', likes: 0, comments: 0 }]);
  });

  // The upload pivot (D5): a page sent by its link is saved from the link too, and stays in Received while that link lives.
  it('saves a page by the link it was sent with, plays it by that key, and lets it go when its owner stops the link', async () => {
    const b = await person();
    made(b.raw, 'pg_sentlink00001', 'Beep Bars', false);
    const k = (await linkKey({ VAULT_SECRET: SECRET }, 'pg_sentlink00001'))!;
    expect((await b.go('/api/fork', { method: 'POST', body: { id: 'pg_sentlink00001' } })).status).toBe(404);
    expect((await b.go('/api/fork', { method: 'POST', body: { id: 'pg_sentlink00001', k: k.slice(0, -1) + (k.endsWith('A') ? 'B' : 'A') } })).status).toBe(404);
    expect((await b.go('/api/fork', { method: 'POST', body: { id: 'pg_sentlink00001', k } })).status).toBe(200);
    const got = (await mine(b)) as { id: string; tiffin: string; kept?: true; key?: string }[];
    expect(got.map((p) => [p.id, p.tiffin, p.kept, p.key])).toEqual([['pg_sentlink00001', 'Received', true, k]]);
    b.raw.prepare("UPDATE pages SET link_gen = -1 WHERE id = 'pg_sentlink00001'").run();
    expect((await mine(b)).map((p) => p.id)).toEqual(['weather']);
    // A new link does not bring it back: it was saved by the one that was stopped.
    b.raw.prepare("UPDATE pages SET link_gen = 2 WHERE id = 'pg_sentlink00001'").run();
    expect((await mine(b)).map((p) => p.id)).toEqual(['weather']);
  });
});
