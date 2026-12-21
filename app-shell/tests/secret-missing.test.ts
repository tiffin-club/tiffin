import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { filesOpenToAll, secretMissing } from '../src/page/link.js';
import { handle } from '../src/worker.js';

/*
 * S3 (security review 12-21): without VAULT_SECRET a page's files opened to anyone who knew its id, wherever it ran. On
 * production that is now shut and said: /api/health is not ok (SECRET_MISSING) and the release does not promote. A twin
 * keeps its way, so a twin without the secret is not broken.
 */
const PROD = 'https://app.tiffin.club', TWIN = 'https://staging.tiffin.club';
const SECRET = btoa(String.fromCharCode(...new Uint8Array(32).fill(5)));
const page = { id: 'pg_a', link_gen: 1, lounge_at: null as number | null };
const health = async (env: Record<string, unknown>) => (await (await handle(new Request(String(env.APP_ORIGIN) + '/api/health'), { ASSETS: {} as Fetcher, ...env } as never)).json()) as { ok: boolean; code?: string };

describe('a private page\'s files without the secret', () => {
  it('are shut on production', async () => {
    expect(await filesOpenToAll({ APP_ORIGIN: PROD }, page)).toBe(false);
    expect(await filesOpenToAll({ APP_ORIGIN: PROD, VAULT_SECRET: 'short' }, page)).toBe(false);
    expect(await secretMissing({ APP_ORIGIN: PROD })).toBe(true);
  });
  it('stay open on a twin, as before', async () => {
    expect(await filesOpenToAll({ APP_ORIGIN: TWIN }, page)).toBe(true);
    expect(await secretMissing({ APP_ORIGIN: TWIN })).toBe(false);
  });
  it('open by their key alone once the secret is there, and a Lounge page\'s to anyone', async () => {
    expect(await filesOpenToAll({ APP_ORIGIN: PROD, VAULT_SECRET: SECRET }, page)).toBe(false);
    expect(await secretMissing({ APP_ORIGIN: PROD, VAULT_SECRET: SECRET })).toBe(false);
    expect(await filesOpenToAll({ APP_ORIGIN: PROD }, { ...page, lounge_at: 1 })).toBe(true);
  });
});

describe('/api/health', () => {
  it('says SECRET_MISSING on production without the secret, and is not ok', async () => {
    expect(await health({ APP_ORIGIN: PROD })).toMatchObject({ ok: false, code: 'SECRET_MISSING' });
    expect(await health({ APP_ORIGIN: PROD, VAULT_SECRET: SECRET })).toMatchObject({ ok: true });
    expect((await health({ APP_ORIGIN: TWIN })).code).toBeUndefined();
  });
  it('stops the release: production is not promoted without VAULT_SECRET, and a host that says SECRET_MISSING fails it', () => {
    const yml = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
    expect(yml).toMatch(/- name: Production has its VAULT_SECRET\n\s+if: env\.TARGET == 'production'/);
    expect(yml.indexOf('Production has its VAULT_SECRET')).toBeLessThan(yml.indexOf('- name: Deploy'));
    expect(yml).toMatch(/\[ "\$CODE" != SECRET_MISSING \]/);
  });
});
