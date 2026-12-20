import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { admin } from '../src/admin/routes.js';
import { forget, isAdmin, KNOBS, tuned, valueOf } from '../src/admin/settings.js';
import { makesADay } from '../src/store/routes.js';
import { pagesADay } from '../src/page/bundle.js';
import { keptTurning } from '../web/src/turning.js';
import { d1 } from './d1.js';

/*
 * /admin (#567 v1): the owner reads and turns the house's knobs (the house model per tier, the default page turn, the
 * daily caps, the C-Side day) with no deploy. A knob set is laid over the env every request, run and tick reads.
 */
const STAGING = 'https://staging.tiffin.club', PROD = 'https://app.tiffin.club';
function world(origin = STAGING, email = 'test-abc@staging.tiffin.club', extra: Record<string, string> = {}) {
  const { db, raw } = d1();
  raw.prepare('INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, \'\', 1)').run('g_1', email, 'A');
  raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(createHash('sha256').update('tok1tok1tok1tok1').digest('hex'), 'g_1', Date.now() + 3_600_000);
  const env = { DB: db, APP_ORIGIN: origin, ...extra } as Record<string, unknown> & { DB: D1Database };
  const go = async (path: string, body?: unknown, cookie = true) => admin(new Request(origin + path, { method: body === undefined ? 'GET' : 'POST', headers: { ...(cookie ? { cookie: 'tf_sess=tok1tok1tok1tok1' } : {}), 'x-tiffin': '1', 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), env as never);
  return { env, go, raw };
}
beforeEach(() => forget());

describe('who may open /admin', () => {
  it('an address in ADMIN_EMAILS anywhere, a test person on a twin only, and nobody else', () => {
    expect(isAdmin({ APP_ORIGIN: PROD, ADMIN_EMAILS: 'Owner@x.example, b@x.example' }, 'owner@x.example')).toBe(true);
    expect(isAdmin({ APP_ORIGIN: PROD }, 'test-1@staging.tiffin.club')).toBe(false);
    expect(isAdmin({ APP_ORIGIN: STAGING }, 'test-1@staging.tiffin.club')).toBe(true);
    expect(isAdmin({ APP_ORIGIN: STAGING }, 'someone@gmail.example')).toBe(false);
    expect(isAdmin({ APP_ORIGIN: STAGING }, '')).toBe(false);
  });
  it('anyone else is answered 404, page and API alike, signed in or not', async () => {
    const w = world(PROD, 'someone@x.example');
    for (const p of ['/admin', '/admin/app.js', '/api/admin']) expect((await w.go(p))!.status).toBe(404);
    expect((await w.go('/api/admin', { key: 'makes_per_day', value: 500 }))!.status).toBe(404);
    expect((await world().go('/admin', undefined, false))!.status).toBe(404);
    expect(await world().go('/api/other')).toBeNull();
  });
});

describe('the knobs', () => {
  it('the page loads its script from its own origin, under a CSP with no inline script', async () => {
    const r = (await world().go('/admin'))!;
    expect(r.status).toBe(200);
    expect(r.headers.get('content-security-policy')).toMatch(/script-src 'self';/);
    expect(await r.text()).toContain('<script src="/admin/app.js"></script>');
  });

  it('reads each knob with where its value comes from, and sets one in bounds only', async () => {
    const w = world(STAGING, 'test-abc@staging.tiffin.club', { MAKES_PER_DAY: '100' });
    const read = async () => (await (await w.go('/api/admin'))!.json()) as { knobs: { key: string; value: string; from: string; setBy?: string }[] };
    expect((await read()).knobs.find((k) => k.key === 'makes_per_day')).toMatchObject({ value: '100', from: 'deploy' });
    expect((await read()).knobs.find((k) => k.key === 'model_top')).toMatchObject({ value: 'claude-opus-5-5', from: 'code' });
    expect((await w.go('/api/admin', { key: 'makes_per_day', value: 5000 }))!.status).toBe(400);
    expect((await w.go('/api/admin', { key: 'model_top', value: 'gpt-4o' }))!.status).toBe(400);
    expect((await w.go('/api/admin', { key: 'nope', value: 1 }))!.status).toBe(400);
    expect((await w.go('/api/admin', { key: 'cside_day_seconds', value: 0 }))!.status).toBe(400); // 0 would switch the meter off
    expect((await w.go('/api/admin', { key: 'makes_per_day', value: 7 }))!.status).toBe(200);
    expect((await read()).knobs.find((k) => k.key === 'makes_per_day')).toMatchObject({ value: '7', from: 'panel', setBy: 'test-abc@staging.tiffin.club' });
    // Taken back: the deploy's value again.
    expect((await w.go('/api/admin', { key: 'makes_per_day', value: null }))!.status).toBe(200);
    expect((await read()).knobs.find((k) => k.key === 'makes_per_day')).toMatchObject({ value: '100', from: 'deploy' });
  });

  it('a knob set is what the next request, run or tick reads, with no deploy', async () => {
    const w = world(STAGING, 'test-abc@staging.tiffin.club', { MAKES_PER_DAY: '100', PAGES_PER_DAY: '120', CSIDE_DAY_SECONDS: '7200' });
    for (const [key, value] of [['makes_per_day', 3], ['pages_per_day', 9], ['cside_day_seconds', 600], ['model_top', 'claude-sonnet-5-5'], ['turn_default', 'cube']] as const)
      expect((await w.go('/api/admin', { key, value }))!.status).toBe(200);
    const env = await tuned(w.env as never) as Record<string, string>;
    expect(makesADay(env as never)).toBe(3);
    expect(pagesADay(env as never)).toBe(9);
    expect(env.CSIDE_DAY_SECONDS).toBe('600');
    expect(env.HOUSE_MODEL_TOP).toBe('claude-sonnet-5-5');
    expect(env.HOUSE_TURN).toBe('cube');
  });

  it('production keeps its own daily caps: the panel says the knob does not apply there', async () => {
    const w = world(PROD, 'owner@x.example', { ADMIN_EMAILS: 'owner@x.example' });
    await w.go('/api/admin', { key: 'makes_per_day', value: 500 });
    const knobs = ((await (await w.go('/api/admin'))!.json()) as { knobs: { key: string; applies?: boolean }[] }).knobs;
    expect(knobs.find((k) => k.key === 'makes_per_day')!.applies).toBe(false);
    expect(makesADay(await tuned(w.env as never))).toBe(12);
  });

  it('every knob takes only its own kind of value', () => {
    for (const k of KNOBS) expect(valueOf(k, k.kind === 'int' ? k.min : k.choices[0])).not.toBeNull();
    expect(valueOf(KNOBS.find((k) => k.key === 'turn_default')!, 'spin')).toBeNull();
  });
});

describe('the house model and the default turn reach where they are read', () => {
  it('the house rail takes the model of each tier from the env, falling back to the code', () => {
    const src = readFileSync(new URL('../src/model/rails/house.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/q\.tier === 'top' \? env\.HOUSE_MODEL_TOP \?\? MODEL : q\.tier === 'write' \? env\.HOUSE_MODEL_WRITE \?\? LATEST\.sonnet : env\.HOUSE_MODEL_DATA \?\? LATEST\.haiku/);
    expect(readFileSync(new URL('../src/worker.ts', import.meta.url), 'utf8').match(/env = metered\(await tuned\(env\)\);/g)).toHaveLength(3);
  });
  it('the default turn shows where neither the account nor the device chose', () => {
    expect(keptTurning(null, null, 'push')).toBe('push');
    expect(keptTurning(null, 'fade', 'push')).toBe('fade');
    expect(keptTurning('paper', 'fade', 'push')).toBe('paper');
    // A cube is the pill's alone now (owner 2026-12-20): kept or set as the house's, it reads as paper, the default.
    expect(keptTurning(null, null, 'cube')).toBe('paper');
    expect(keptTurning(null, null, undefined)).toBe('paper');
  });
});
