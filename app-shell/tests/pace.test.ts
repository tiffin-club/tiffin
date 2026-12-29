import { describe, expect, it } from 'vitest';
import { forgetPaces, pace, PACE_DAYS } from '../src/beat/pace.js';
import { d1 } from './d1.js';

const STAGING = 'https://staging.tiffin.club', move = { m: 'box', d: 12.4, p: 90, g: 210, s: 160, f: 30, w: 700, n: 3 };
const send = (env: Parameters<typeof pace>[1], body: unknown, headers: Record<string, string> = { 'x-tiffin': '1' }) => pace(new Request(STAGING + '/api/pace', { method: 'POST', headers, body: JSON.stringify(body) }), env);

describe('how fast the app answers a hand is kept, and nothing of whose it is', () => {
  it('a twin keeps the times, the build and the device, and drops all else that came', async () => {
    const { db, raw } = d1(), env = { DB: db, APP_ORIGIN: STAGING, RELEASE: 'abc' };
    const r = await send(env, { build: 'main-X1', device: 'iPhone 26.4 393x852@3<script>', page: 'pg_abcdefghijkl', moves: [{ ...move, page: 'pg_abcdefghijkl' }, { m: 'box' }, { ...move, m: 'someone@example.com' }] });
    expect(await r!.json()).toEqual({ ok: 1 });
    const row = raw.prepare('SELECT release, build, device, moves FROM paces').get() as Record<string, string>;
    expect({ ...row }).toEqual({ release: 'abc', build: 'main-X1', device: 'iPhone 26.4 393x852@3script', moves: JSON.stringify([{ ...move, d: 12 }]) });
  });
  it('production answers that it is not there, and what is no pace is refused', async () => {
    const { db, raw } = d1(), env = { DB: db, APP_ORIGIN: STAGING };
    expect((await send({ ...env, APP_ORIGIN: 'https://app.tiffin.club' }, { moves: [move] }))!.status).toBe(404);
    expect((await send(env, { moves: [move] }, {}))!.status).toBe(403);
    expect((await send(env, { moves: [{ m: 'box', d: -1 }] }))!.status).toBe(400);
    expect((await send(env, { moves: [], more: 'x'.repeat(9000) }))!.status).toBe(413);
    expect(raw.prepare('SELECT COUNT(*) n FROM paces').get()).toMatchObject({ n: 0 });
  });
  it('is forgotten after its days', async () => {
    const { db, raw } = d1(); await send({ DB: db, APP_ORIGIN: STAGING }, { moves: [move] });
    await forgetPaces(db, Date.now() + (PACE_DAYS - 1) * 864e5); expect(raw.prepare('SELECT COUNT(*) n FROM paces').get()).toMatchObject({ n: 1 });
    await forgetPaces(db, Date.now() + (PACE_DAYS + 1) * 864e5); expect(raw.prepare('SELECT COUNT(*) n FROM paces').get()).toMatchObject({ n: 0 });
  });
});
