import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { signalOf, signals } from '../src/marks/signals.js';
import { foldSigs, readOfSigs, seenOfSigs, sigsOfDevice, unsent, type Sig } from '../web/src/signals.js';
import { d1 } from './d1.js';

/*
 * Owner 2026-12-20, Phase 3 item 11: what a person read and saw follows the person, not the browser. Before this, read and
 * seen lived in one browser's localStorage, so a second device showed old works as new.
 */
const ORIGIN = 'https://staging.tiffin.club';
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
async function person() {
  const { db, raw } = d1();
  const env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' }, jar = new Map<string, string>();
  const go = async (path: string, method = 'GET', body?: unknown): Promise<Response> => {
    const req = new Request(ORIGIN + path, { method, headers: { 'x-tiffin': '1', 'content-type': 'application/json', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const r = (await account(req, env)) ?? (await signals(req, env))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me'); await go('/auth/test', 'POST', {}); await go('/api/age', 'POST', { year: 1990 }); await go('/api/join', 'POST', {});
  const list = async (): Promise<Sig[]> => ((await (await go('/api/signals')).json()) as { signals: Sig[] }).signals;
  return { go, list, raw };
}
const T = Date.now() - 3_600_000;

describe('signals follow the person', () => {
  it('keeps the first read, the most plays seen, the newer weight and the later leaving', async () => {
    const { go, list } = await person();
    expect((await go('/api/signals', 'POST', { signals: [{ page: 'pg_abcdefghijkl', read_at: T, used: 3 }] })).status).toBe(200);
    await go('/api/signals', 'POST', { signals: [{ page: 'pg_abcdefghijkl', read_at: T + 5, used: 2, w: 2.5, w_at: T + 9, h: 21, left_at: T + 9, done: true }] });
    await go('/api/signals', 'POST', { signals: [{ page: 'pg_abcdefghijkl', w: -9, w_at: T + 1 }] });
    expect(await list()).toEqual([{ page: 'pg_abcdefghijkl', read_at: T, used: 3, w: 2.5, w_at: T + 9, h: 21, left_at: T + 9, done: true }]);
  });
  it('refuses what is not a page or says nothing, and answers no one signed out', async () => {
    expect(signalOf({ page: 'not a page', read_at: T })).toBeNull();
    expect(signalOf({ page: 'pg_abcdefghijkl' })).toBeNull();
    expect(signalOf({ page: 'pg_abcdefghijkl', w: 1 })).toBeNull();
    expect(signalOf({ page: 'pg_abcdefghijkl', w: 1, w_at: 'x' })).toBeNull();
    // The device's copy of a page only read: w 0 and no w_at, as web/src/signals.ts sends it (the first staging sync was refused for this).
    expect(signalOf({ page: 'pg_abcdefghijkl', read_at: T, used: null, w: 0, w_at: null, h: null, left_at: null, done: false })).toMatchObject({ read_at: T, w: 0, w_at: null });
    expect(signalOf({ page: 'pg_abcdefghijkl', read_at: Date.now() + 864e5 })).toBeNull();
    const { db } = d1();
    const r = await signals(new Request(ORIGIN + '/api/signals'), { DB: db });
    expect(await r!.json()).toEqual({ signals: [] });
    expect((await signals(new Request(ORIGIN + '/api/signals', { method: 'POST', headers: { 'x-tiffin': '1' }, body: '{}' }), { DB: db }))!.status).toBe(401);
  });
  it('forgets a dragged-away signal but keeps the page read; with no page, wipes them all', async () => {
    const { go, list } = await person();
    await go('/api/signals', 'POST', { signals: [{ page: 'pg_abcdefghijkl', read_at: T, w: 3, w_at: T, h: 8 }, { page: 'pg_bbbbbbbbbbbb', w: 1, w_at: T }] });
    await go('/api/signals?page=pg_abcdefghijkl', 'DELETE');
    expect((await list()).find((s) => s.page === 'pg_abcdefghijkl')).toMatchObject({ read_at: T, w: 0, w_at: null, h: null });
    await go('/api/signals', 'DELETE');
    expect(await list()).toEqual([]);
  });
  it('folds a second device: what was read there is read here, and only what the server lacks is sent', () => {
    const phone = sigsOfDevice({ pg_a: T }, { _: T, pg_b: 4 });
    const server: Sig[] = [{ page: 'pg_c', read_at: T + 1, used: null, w: 0, w_at: null, h: null, left_at: null, done: false }, { page: 'pg_b', read_at: null, used: 7, w: 0, w_at: null, h: null, left_at: null, done: false }];
    const all = foldSigs(phone, server);
    expect(readOfSigs({}, all)).toEqual({ pg_a: T, pg_c: T + 1 });
    expect(seenOfSigs({ _: T }, all)).toEqual({ _: T, pg_b: 7 });
    expect(unsent(all, foldSigs({}, server)).map((s) => s.page)).toEqual(['pg_a']);
  });
  it('is asked before the Lounge picks its first work, and sent a moment after it changes', () => {
    const app = read('../web/src/App.tsx');
    expect(app).toMatch(/me\?\.person \? was\?\.signals \?\? api\.signals\(\) : Promise\.resolve\(null\)/);
    expect(app).toMatch(/localStorage\.setItem\(READ, JSON\.stringify\(readOfSigs\([\s\S]*?readThen\.current = readOf\(localStorage\.getItem\(READ\)\)/);
    expect(app).toMatch(/const list = unsent\(sigs, was\);[\s\S]*?api\.sendSignals\(list\)/);
    expect(read('../src/app.ts')).toMatch(/\(await signals\(request, env\)\)/);
  });
});
