import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { audit } from '../src/admin/audit.js';
import { forget, KNOBS, knobKey, tuned, valueOf } from '../src/admin/settings.js';
import { makesADay } from '../src/store/routes.js';
import { pagesADay } from '../src/page/bundle.js';
import { keptTurning } from '../web/src/turning.js';
import { d1 } from './d1.js';

/*
 * The settings read without a deploy (src/admin/settings.ts): a row set is laid over the env every request, run and tick
 * reads. And the audit log, which nothing changes or deletes.
 */
const STAGING = 'https://staging.tiffin.club', PROD = 'https://app.tiffin.club';
const read = (f: string): string => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
function world(origin: string, set: Record<string, string>, extra: Record<string, string> = {}) {
  const { db, raw } = d1();
  for (const [key, value] of Object.entries(set)) raw.prepare("INSERT INTO settings (key, value, set_by, set_at) VALUES (?, ?, 'someone', 1)").run(key, value);
  return { DB: db, APP_ORIGIN: origin, ...extra } as Record<string, unknown> & { DB: D1Database };
}
beforeEach(() => forget());

describe('the settings', () => {
  it('a row set is what the next request, run or tick reads, with no deploy', async () => {
    const env = await tuned(world(STAGING, { makes_per_day: '3', pages_per_day: '9', model_top: 'claude-sonnet-5-5', turn_default: 'cube' },
      { MAKES_PER_DAY: '100', PAGES_PER_DAY: '120' }) as never) as Record<string, string>;
    expect(makesADay(env as never)).toBe(3);
    expect(pagesADay(env as never)).toBe(9);
    expect(env.HOUSE_MODEL_TOP).toBe('claude-sonnet-5-5');
    expect(env.HOUSE_TURN).toBe('cube');
  });

  it('with no row, or one out of its bounds, the deploy\'s value stands', async () => {
    const env = await tuned(world(STAGING, { makes_per_day: '5000', model_top: 'gpt-4o', nope: '1' }, { MAKES_PER_DAY: '100' }) as never) as Record<string, string>;
    expect(env).toMatchObject({ MAKES_PER_DAY: '100' });
    expect(env.HOUSE_MODEL_TOP).toBeUndefined();
  });

  it('nobody waits for them while the last ones are a moment old: newer ones are read after the answer, by one for all', async () => {
    vi.useFakeTimers();
    try {
      const env = world(STAGING, { makes_per_day: '3' }), prepare = env.DB.prepare.bind(env.DB), waits: Promise<unknown>[] = [], wait = (p: Promise<unknown>): void => { waits.push(p); };
      let reads = 0; env.DB.prepare = (q: string) => { reads++; return prepare(q); };
      const a_day = async (): Promise<unknown> => ((await tuned(env, wait)) as Record<string, unknown>).MAKES_PER_DAY;
      expect([await a_day(), await a_day(), reads]).toEqual(['3', '3', 1]);
      await prepare("UPDATE settings SET value = '4' WHERE key = 'makes_per_day'").run();
      vi.advanceTimersByTime(11_000);
      expect([...await Promise.all([a_day(), a_day()]), waits.length]).toEqual(['3', '3', 1]);
      await Promise.all(waits);
      expect([await a_day(), reads]).toEqual(['4', 2]);
      // After a minute nobody asked, what was known is not given any more.
      await prepare("UPDATE settings SET value = '5' WHERE key = 'makes_per_day'").run();
      vi.advanceTimersByTime(61_000);
      expect(await a_day()).toBe('5');
    } finally { vi.useRealTimers(); }
  });

  it('are read from the copy of the database nearest the Worker', async () => {
    const env = world(STAGING, { makes_per_day: '3' }), copy = { prepare: env.DB.prepare.bind(env.DB) }, at: string[] = [];
    const DB = { prepare: () => { throw new Error('the original was read'); }, withSession: (from: string) => { at.push(from); return copy; } } as unknown as D1Database;
    expect(((await tuned({ ...env, DB })) as Record<string, unknown>).MAKES_PER_DAY).toBe('3');
    expect(at).toEqual(['first-unconstrained']);
  });

  it('production keeps its own daily caps whatever the row says', async () => {
    expect(makesADay(await tuned(world(PROD, { makes_per_day: '500' }) as never))).toBe(12);
  });

  it('every setting takes only its own kind of value', () => {
    for (const k of KNOBS) expect(valueOf(k, k.kind === 'int' ? k.min : k.choices[0])).not.toBeNull();
    expect(valueOf(KNOBS.find((k) => k.key === 'turn_default')!, 'spin')).toBeNull();
  });

  it('keeps hermes rows apart from staging ones', async () => {
    expect(knobKey({ PLACE: 'hermes' }, 'model_top')).toBe('hermes:model_top');
    expect(knobKey({ PLACE: 'staging' }, 'model_top')).toBe('model_top');
    const env = world(STAGING, { makes_per_day: '5', 'hermes:makes_per_day': '9' });
    expect((await tuned({ ...env, PLACE: 'hermes' }) as Record<string, unknown>).MAKES_PER_DAY).toBe('9');
    forget();
    expect((await tuned({ ...env, PLACE: 'staging' }) as Record<string, unknown>).MAKES_PER_DAY).toBe('5');
    expect(read('migrations/0058_audit_log.sql')).toMatch(/INSERT OR IGNORE INTO settings .* SELECT 'hermes:' \|\| key/);
  });
});

describe('the house model and the default turn reach where they are read', () => {
  // The model each call is then made on: tests/house.test.ts.
  it('every way into the app reads them', () => {
    expect(read('src/app.ts').match(/env = metered\(await tuned\(env(?:, wait)?\)\);/g)).toHaveLength(3);
  });
  it('the default turn shows where neither the account nor the device chose', () => {
    expect(keptTurning(null, null, 'push')).toBe('push');
    expect(keptTurning(null, 'fade', 'push')).toBe('fade');
    expect(keptTurning('paper', 'fade', 'push')).toBe('paper');
    // A cube is the pill's alone now (owner 2026-12-20): kept or set as the house's, it reads as paper, the default.
    expect(keptTurning(null, null, 'cube')).toBe('push');
    expect(keptTurning(null, null, undefined)).toBe('push');
  });
});

describe('audit log', () => {
  it('writes each act with who, role, what, before and after', async () => {
    const binds: unknown[][] = [];
    const db = { prepare: (sql: string) => ({ bind: (...a: unknown[]) => { binds.push([sql, ...a]); return { run: async () => ({}) }; } }) } as unknown as D1Database;
    await audit(db, { actor: 'own@x.test', role: 'owner_ops', action: 'admin.knob', target: 'model_top', before: 'a', after: 'b', place: 'hermes' }, 5);
    expect(binds[0]?.[0]).toMatch(/^INSERT INTO audit_log/);
    expect(binds[0]?.slice(1)).toEqual([5, 'own@x.test', 'owner_ops', 'admin.knob', 'model_top', '"a"', '"b"', 'hermes']);
  });
  it('holds a refresh used twice, an account deleted and a child\'s report', () => {
    expect(read('src/connector/oauth.ts')).toMatch(/action: 'oauth\.refresh_reuse'/);
    expect(read('src/account/profile.ts')).toMatch(/action: 'account\.deleted'/);
    expect(read('src/page/report.ts')).toMatch(/action: 'report\.child_held'/);
  });
  it('is never changed or deleted by any code', () => {
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
    for (const f of walk(new URL('../src', import.meta.url).pathname).filter((x) => x.endsWith('.ts'))) expect(readFileSync(f, 'utf8'), f).not.toMatch(/(DELETE FROM|UPDATE|DROP TABLE)\s+audit_log/i);
  });
});
