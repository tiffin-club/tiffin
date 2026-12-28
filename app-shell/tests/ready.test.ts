import { readFileSync } from 'node:fs';
import { unstable_readConfig } from 'wrangler';
import { describe, expect, it } from 'vitest';
import { ADMIN, missing, SECRETS, type Binding } from '../scripts/ready.mjs';

/* Production goes out only where all it stands on is there (scripts/ready.mjs, release.yml): its browser, its admin, its secrets. */
const config = unstable_readConfig({ config: new URL('../wrangler.toml', import.meta.url).pathname }, { hideWarnings: true });
const DB = config.d1_databases[0]!.database_id!, R2 = config.r2_buckets[0]!.bucket_name!, CSIDE = 'tiffin-cside-production', BELL = 'tiffin-bell-production';
const there = (): Record<string, Binding[] | null> => ({
  [CSIDE]: [], [BELL]: [], 'tiffin-app': SECRETS.map((name) => ({ type: 'secret_text', name })),
  [ADMIN]: [{ type: 'd1', name: 'DB', id: 'staging' }, { type: 'd1', name: 'PRODUCTION_DB', id: DB }, { type: 'r2_bucket', name: 'PRODUCTION_R2', bucket_name: R2 }, { type: 'queue', name: 'PRODUCTION_LOOKS', queue_name: 'tiffin-looks' }],
});
const ask = (w: Record<string, Binding[] | null>, given: string[] = [], c: Parameters<typeof missing>[0] = config): Promise<string[]> => missing(c, given, { bindings: async (n) => w[n] ?? null });

describe('production goes out only where all it stands on is there', () => {
  it('goes with its browser, its admin and its secrets, on the Worker or in the release', async () => {
    expect(await ask(there())).toEqual([]);
    expect(await ask({ ...there(), 'tiffin-app': null }, SECRETS)).toEqual([]);
  });
  it('stops where any one of them is missing, and names it', async () => {
    expect(await ask({ ...there(), [CSIDE]: null })).toEqual([expect.stringContaining('no Worker ' + CSIDE)]);
    expect(await ask({ ...there(), [BELL]: null })).toEqual([expect.stringContaining('no Worker ' + BELL)]);
    for (const s of SECRETS) expect(await ask({ ...there(), 'tiffin-app': [] }, SECRETS.filter((x) => x !== s))).toEqual([`the secret ${s} is not set`]);
    expect(await ask({ ...there(), [ADMIN]: null })).toEqual([`there is no Worker ${ADMIN}`]);
    const all = there()[ADMIN]!;
    for (const type of ['r2_bucket', 'queue']) expect(await ask({ ...there(), [ADMIN]: all.filter((b) => b.type !== type) }), type).toHaveLength(1);
    expect(await ask({ ...there(), [ADMIN]: all.filter((b) => b.id !== DB) })).toEqual([expect.stringContaining('does not work on production')]);
    expect(await ask(there(), [], { ...config, services: [] })).toEqual(['wrangler.toml binds no CSIDE']);
  });
  it("stops where a twin's secret is set: it opens the test sign-in", async () => {
    expect(await ask(there(), ['STAGING_PASS'])).toEqual([expect.stringContaining('STAGING_PASS')]);
  });
  it("is production's own: no database, bucket, queue or browser of staging's", () => {
    const twin = unstable_readConfig({ config: new URL('../wrangler.toml', import.meta.url).pathname, env: 'staging' }, { hideWarnings: true });
    const names = (c: typeof config): unknown[] => [c.d1_databases[0]!.database_id, c.r2_buckets[0]!.bucket_name, c.services![0]!.service, c.durable_objects.bindings[0]!.script_name, ...c.queues.producers!.map((q: { queue: string }) => q.queue)];
    expect(names(config).filter((n) => names(twin).includes(n))).toEqual([]); expect(names(config).every(Boolean)).toBe(true);
  });
  it('is asked before the release touches anything of production', () => {
    const yml = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
    const at = yml.indexOf('- name: Production has all it stands on'), step = yml.slice(at, yml.indexOf('- name: ', at + 9));
    expect(step).toMatch(/if: env\.TARGET == 'production'[\s\S]*run: node scripts\/ready\.mjs/);
    // Names go to it, never a value.
    expect(step.replace(/\$\{\{ secrets\.(\w+) && '\1' \|\| '' \}\}/g, '')).not.toContain('secrets.');
    for (const later of ['- name: D1 bookmark before migrating', '- name: Migrate the target', '- name: Worker secrets', '- name: Deploy']) expect(at, later).toBeLessThan(yml.indexOf(later));
  });
});
