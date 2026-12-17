import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { pages, publishPage, unseenOf } from '../src/page/bundle.js';
import { sharedShell } from '../src/page/share.js';
import { stores } from '../src/store/routes.js';
import { d1 } from './d1.js';

/*
 * Staging and Hermes are two Workers on one D1 and one R2 (wrangler.toml, the locked topology: Hermes is the owner's
 * space on staging's data). A page made on one played on the other by its id. Each page now keeps the place it was
 * made in (pages.place: '' for the D1's own host, 'hermes' for hermes.tiffin.club), and is found nowhere else.
 */
const HTML = '<!doctype html><html><head><title>t</title></head><body><h1>Banff</h1></body></html>';

function r2() {
  const kept = new Map<string, string>();
  return { put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : ''); return {}; }, get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)!, body: kept.get(k), size: kept.get(k)!.length } : null), head: async () => null, list: async () => ({ objects: [], truncated: false }), delete: async () => undefined } as unknown as R2Bucket;
}

async function twins() {
  // One person, signed in on both: one cookie jar.
  const shared = d1(), bucket = r2(), jar = new Map<string, string>();
  const at = (origin: string, extra: Record<string, string> = {}) => {
    const env = { DB: shared.db, R2: bucket, APP_ORIGIN: origin, STAGING_PASS: 'phrase', ...extra };
    const go = async (path: string, init: { method?: string; body?: unknown; dest?: string } = {}): Promise<Response> => {
      const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
      if (init.method && init.method !== 'GET') headers.set('x-tiffin', '1');
      if (init.dest) headers.set('sec-fetch-dest', init.dest);
      const req = new Request(origin + path, { method: init.method ?? 'GET', headers, ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}) });
      const r = (await account(req, env as never)) ?? (await pages(req, env)) ?? (await stores(req, env, []))!;
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
      return r;
    };
    return { env, go };
  };
  const staging = at('https://staging.tiffin.club'), hermes = at('https://hermes.tiffin.club', { PLACE: 'hermes' });
  // One person, signed in on both (the same people table).
  await staging.go('/api/me'); await staging.go('/auth/test', { method: 'POST' }); await staging.go('/api/age', { method: 'POST', body: { year: 1990 } }); await staging.go('/api/join', { method: 'POST', body: {} });
  const person = (shared.raw.prepare('SELECT id FROM people').get() as { id: string }).id;
  return { staging, hermes, person, raw: shared.raw, db: shared.db };
}

describe('a page plays only where it was made', () => {
  it('a page made on staging is not found on hermes, and one made on hermes not on staging', async () => {
    const w = await twins();
    const [s] = await publishPage(w.staging.env, w.person, { subject: 'Banff', title: 'On staging', html: HTML });
    const [h] = await publishPage(w.hermes.env, w.person, { subject: 'Banff', title: 'On hermes', html: HTML });
    const sid = (s as { id: string }).id, hid = (h as { id: string }).id;
    expect(w.raw.prepare('SELECT place FROM pages ORDER BY rowid').all().map((r) => (r as { place: string }).place)).toEqual(['', 'hermes']);
    for (const [here, mine, other] of [[w.staging, sid, hid], [w.hermes, hid, sid]] as const) {
      expect((await here.go(`/play/${mine}`, { dest: 'iframe' })).status).toBe(200);
      expect((await here.go(`/api/pages/${mine}`)).status).toBe(200);
      expect((await here.go(`/play/${other}`, { dest: 'iframe' })).status).toBe(404);
      expect((await here.go(`/play/${other}/assets/a.png`)).status).toBe(404);
      expect((await here.go(`/api/pages/${other}`)).status).toBe(404);
    }
  });

  it('Mine and the Lounge list only the pages of their own place', async () => {
    const w = await twins();
    const [s] = await publishPage(w.staging.env, w.person, { subject: 'Banff', title: 'On staging', html: HTML });
    const [h] = await publishPage(w.hermes.env, w.person, { subject: 'Banff', title: 'On hermes', html: HTML });
    w.raw.prepare('UPDATE pages SET lounge_at = 1').run();
    const ids = async (t: typeof w.staging, tab: string) => ((await (await t.go(`/api/feed?tab=${tab}`)).json()) as { pages: { id: string }[] }).pages.map((p) => p.id);
    const sid = (s as { id: string }).id, hid = (h as { id: string }).id;
    for (const tab of ['mine', 'lounge']) {
      expect(await ids(w.staging, tab)).toContain(sid); expect(await ids(w.staging, tab)).not.toContain(hid);
      expect(await ids(w.hermes, tab)).toContain(hid); expect(await ids(w.hermes, tab)).not.toContain(sid);
    }
  });

  it('a link names its page only where the page was made', async () => {
    const w = await twins();
    const [s] = await publishPage(w.staging.env, w.person, { subject: 'Banff', title: 'On staging', html: HTML });
    const shell = '<html><head></head><body></body></html>', id = (s as { id: string }).id;
    expect(await sharedShell(shell, w.db, id, 'https://staging.tiffin.club', '', async () => true)).toContain('On staging');
    expect(await sharedShell(shell, w.db, id, 'https://hermes.tiffin.club', 'hermes', async () => true)).toBeNull();
  });

  it('the keeper, which ticks on staging alone, adds a page to a tiffin in the place of that tiffin\'s pages', () => {
    const src = readFileSync(new URL('../src/keep/keeper.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/publishPage\(\{ \.\.\.env, PLACE: await placeOfTrack\(env\.DB, t\.id\) \}/);
  });

  it('hermes says its place in wrangler.toml; staging and production say none', () => {
    const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
    expect(toml.match(/PLACE = "hermes"/g)).toHaveLength(1);
    expect(toml.split('[env.hermes]')[1]).toMatch(/PLACE = "hermes"/);
  });
  it('the pages offered while another is made (unseen) are of this place only', async () => {
    const w = await twins();
    await publishPage(w.staging.env, w.person, { subject: 'Banff', title: 'On staging', html: HTML });
    await publishPage(w.hermes.env, w.person, { subject: 'Banff', title: 'On hermes', html: HTML });
    expect((await unseenOf(w.db, w.person)).map((p) => p.title)).toEqual(['On staging']);
    expect((await unseenOf(w.db, w.person, 'hermes')).map((p) => p.title)).toEqual(['On hermes']);
  });
});
