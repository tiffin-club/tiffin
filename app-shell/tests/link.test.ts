import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { pages, publishPage } from '../src/page/bundle.js';
import { canSee, LINK_DAYS, linkKey, linkOpens } from '../src/page/link.js';
import { sharedShell } from '../src/page/share.js';
import { stores } from '../src/store/routes.js';
import { d1 } from './d1.js';
import { linkedOf } from '../web/src/reach.js';

/*
 * Owner 12-17: a page's id is not its key. A page in Mine plays for its owner, signed in, and for anyone else only by
 * the link its owner shared (/?p=<id>&k=<key>, signed). Since the upload pivot (D4) the link lives until its owner stops it:
 * Stop link shuts it, New link opens a new one in its place. A page sent to the Lounge plays for anyone.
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

describe('a page in Mine is its owner\'s; its link is not its key', () => {
  it('plays for its owner, and for nobody else by its id alone', async () => {
    const w = await world();
    expect((await w.owner.go(`/play/${w.id}`, { dest: 'iframe' })).status).toBe(200);
    expect((await w.owner.go(`/api/pages/${w.id}`)).status).toBe(200);
    for (const who of [w.stranger, w.nobody]) {
      expect((await who.go(`/play/${w.id}`, { dest: 'iframe' })).status).toBe(404);
      expect((await who.go(`/play/${w.id}`, { dest: 'document' })).status).toBe(404);
      // Owner 12-18: a link to it says why it does not open (it is not public), never that it is gone.
      const r = await who.go(`/api/pages/${w.id}`);
      expect(r.status).toBe(403);
      expect(await r.json()).toEqual({ error: 'NOT_PUBLIC' });
    }
    expect((await w.nobody.go('/api/pages/pg_000000000000000000')).status).toBe(404);
    expect((await w.stranger.go(`/api/pages/${w.id}/load`)).status).toBe(404);
  });

  it('opened by its link, it has its picture in the app: its owner, and whoever has the link', async () => {
    const w = await world(), key = ((await (await w.owner.go('/api/feed?tab=mine')).json()) as { pages: { id: string; key?: string }[] }).pages[0]!.key!;
    const read = async (who: typeof w.owner, k: string | null): Promise<string | undefined> => linkedOf(w.id, await (await who.go(`/api/pages/${w.id}${k ? `?k=${key}` : ''}`)).json() as never, k)!.page.cover;
    expect(await read(w.owner, null)).toBeUndefined();
    w.raw.prepare("UPDATE pages SET cover = 'tiffin-front.jpg' WHERE id = ?").run(w.id); await w.env.R2.put(`pages/${w.id}/assets/tiffin-front.jpg`, 'a picture');
    for (const [who, k] of [[w.owner, null], [w.owner, key], [w.stranger, key], [w.nobody, key]] as const) { const at = await read(who, k); expect(at).toMatch(/^\/play\/pg_/); expect((await who.go(at!, { dest: 'image' })).status).toBe(200); }
  });

  it('the owner\'s Mine carries each page\'s key, and the link with it plays for anyone, with no day it ends', async () => {
    const w = await world();
    const mine = ((await (await w.owner.go('/api/feed?tab=mine')).json()) as { pages: { id: string; key?: string }[] }).pages;
    const key = mine.find((p) => p.id === w.id)!.key!;
    expect(key).toMatch(/^g1\.[A-Za-z0-9_-]{43}$/);
    for (const who of [w.stranger, w.nobody]) {
      expect((await who.go(`/play/${w.id}?k=${key}`, { dest: 'iframe' })).status).toBe(200);
      expect((await who.go(`/api/pages/${w.id}?k=${key}`)).status).toBe(200);
    }
    // Opened by itself with its key, it is sent to the app with the key.
    expect((await w.nobody.go(`/play/${w.id}?k=${key}`, { dest: 'document' })).headers.get('location')).toBe(`${ORIGIN}/?p=${w.id}&k=${key}`);
    const page = { id: w.id, link_gen: 1 };
    // Years on, it still opens: a link ends only when its owner stops it.
    expect(await linkOpens(w.env, page, key, Date.now() + 3 * 365 * 86_400_000)).toBe(true);
    // A key for one page opens no other; one signed with another secret, or changed, opens nothing.
    expect(await linkOpens(w.env, { id: 'pg_other00000000', link_gen: 1 }, key)).toBe(false);
    expect(await linkOpens({ VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(8))) }, page, key)).toBe(false);
    expect(await linkOpens(w.env, page, key.slice(0, -1) + (key.endsWith('A') ? 'B' : 'A'))).toBe(false);
    // Without the secret, no key is given and none opens.
    expect(await linkKey({}, w.id)).toBeNull();
    expect(await linkOpens({}, page, key)).toBe(false);
  });

  it('its owner stops the link and nothing opens by it; a new link opens, and the old one stays shut', async () => {
    const w = await world();
    const key = (await linkKey(w.env, w.id))!;
    expect((await w.stranger.go(`/api/pages/${w.id}/link`, { method: 'POST', body: { stop: true } })).status).toBe(403);
    const stopped = await w.owner.go(`/api/pages/${w.id}/link`, { method: 'POST', body: { stop: true } });
    expect(await stopped.json()).toEqual({ ok: true, key: null });
    expect((await w.nobody.go(`/play/${w.id}?k=${key}`, { dest: 'iframe' })).status).toBe(404);
    expect((await w.nobody.go(`/api/pages/${w.id}?k=${key}`)).status).toBe(403);
    // Mine gives no key for a stopped link, and the owner still plays it.
    const mine = ((await (await w.owner.go('/api/feed?tab=mine')).json()) as { pages: { id: string; key?: string }[] }).pages;
    expect(mine.find((p) => p.id === w.id)!.key).toBeUndefined();
    expect((await w.owner.go(`/play/${w.id}`, { dest: 'iframe' })).status).toBe(200);
    const fresh = ((await (await w.owner.go(`/api/pages/${w.id}/link`, { method: 'POST', body: {} })).json()) as { key: string }).key;
    expect(fresh).toMatch(/^g2\./);
    expect((await w.nobody.go(`/play/${w.id}?k=${fresh}`, { dest: 'iframe' })).status).toBe(200);
    expect((await w.nobody.go(`/play/${w.id}?k=${key}`, { dest: 'iframe' })).status).toBe(404);
  });

  it('a closed link says what it will be and stays closed; opened, it is that one, and opening it again changes nothing', async () => {
    const w = await world(), post = async (body: object): Promise<{ key: string | null }> => (await (await w.owner.go(`/api/pages/${w.id}/link`, { method: 'POST', body })).json()) as { key: string | null };
    const plays = async (key: string): Promise<number> => (await w.nobody.go(`/play/${w.id}?k=${key}`, { dest: 'iframe' })).status;
    const first = (await post({ next: true })).key!;
    expect(await plays(first)).toBe(200); expect((await post({ open: true })).key).toBe(first);
    await post({ stop: true });
    const next = (await post({ next: true })).key!;
    expect(next).not.toBe(first); expect(await plays(next)).toBe(404);
    expect((await post({ open: true })).key).toBe(next); expect((await post({ open: true })).key).toBe(next);
    expect(await plays(next)).toBe(200); expect(await plays(first)).toBe(404);
    expect((await w.stranger.go(`/api/pages/${w.id}/link`, { method: 'POST', body: { next: true } })).status).toBe(403);
  });

  it('a key given before (30 days) opens until its day, and only while the page is on its first link', async () => {
    const w = await world();
    // As linkKey made them before the upload pivot: `<until in base36>.<HMAC of "<id>.<until>">`.
    const old = async (until: number): Promise<string> => {
      const raw = Uint8Array.from(atob(SECRET), (c) => c.charCodeAt(0));
      const ikm = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
      const h = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('tiffin-page-link-v1'), info: new TextEncoder().encode('page-link') }, ikm, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']);
      const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', h, new TextEncoder().encode(`${w.id}.${until}`))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      return `${until.toString(36)}.${sig}`;
    };
    const until = (Math.floor(Date.now() / 86_400_000) + LINK_DAYS) * 86_400_000, key = await old(until);
    expect(await linkOpens(w.env, { id: w.id, link_gen: 1 }, key)).toBe(true);
    expect(await linkOpens(w.env, { id: w.id, link_gen: 1 }, key, until + 1)).toBe(false);
    expect(await linkOpens(w.env, { id: w.id, link_gen: -1 }, key)).toBe(false);
    expect(await linkOpens(w.env, { id: w.id, link_gen: 2 }, key)).toBe(false);
    expect((await w.nobody.go(`/play/${w.id}?k=${key}`, { dest: 'iframe' })).status).toBe(200);
  });

  it('an upload answers with its link, which plays for anyone signed out', async () => {
    const w = await world();
    const person = (w.raw.prepare('SELECT made_by FROM pages').get() as { made_by: string }).made_by;
    const [made] = await publishPage(w.env, person, { subject: 'Banff', title: 'Sent on', html: HTML });
    const link = (made as { id: string; link: string }).link;
    expect(link).toMatch(new RegExp(`^${ORIGIN}/\\?p=pg_[a-z0-9]+&k=g1\\.`));
    const u = new URL(link);
    expect((await w.nobody.go(`/play/${u.searchParams.get('p')}?k=${u.searchParams.get('k')}`, { dest: 'iframe' })).status).toBe(200);
  });

  it('a page in the Lounge plays for anyone; taken back to Mine, it is its owner\'s again', async () => {
    const w = await world();
    await w.owner.go(`/api/pages/${w.id}/lounge`, { method: 'POST', body: { on: true } });
    expect((await w.nobody.go(`/play/${w.id}`, { dest: 'iframe' })).status).toBe(200);
    expect((await w.nobody.go(`/api/pages/${w.id}`)).status).toBe(200);
    await w.owner.go(`/api/pages/${w.id}/lounge`, { method: 'POST', body: { on: false } });
    expect((await w.nobody.go(`/play/${w.id}`, { dest: 'iframe' })).status).toBe(404);
  });

  // P0-3 (audit 12-21): signed out on a Lounge page's link, the page's load and action answered 401, with console errors.
  it('a page anyone may play reads its data signed out, keeps nothing for nobody, and stays shut to a stranger by id alone', async () => {
    const w = await world();
    expect((await w.nobody.go(`/api/pages/${w.id}/load`)).status).toBe(404);
    expect((await w.nobody.go(`/api/pages/${w.id}/action`, { method: 'POST', body: { set: { a: 1 } } })).status).toBe(404);
    const key = (await linkKey(w.env, w.id))!;
    const byKey = await w.nobody.go(`/api/pages/${w.id}/load?k=${key}`);
    expect(byKey.status).toBe(200);
    expect(((await byKey.json()) as { mine: unknown }).mine).toBeNull();
    await w.owner.go(`/api/pages/${w.id}/lounge`, { method: 'POST', body: { on: true } });
    const load = await w.nobody.go(`/api/pages/${w.id}/load`);
    expect(load.status).toBe(200);
    expect(((await load.json()) as { mine: unknown }).mine).toBeNull();
    const act = await w.nobody.go(`/api/pages/${w.id}/action`, { method: 'POST', body: { set: { a: 1 } } });
    expect(act.status).toBe(200);
    expect(await act.json()).toEqual({ mine: null, kept: false });
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM page_state').get()).toEqual({ n: 0 });
  });

  it('its link tags name it only to whom it plays for', async () => {
    const w = await world();
    const shell = '<html><head></head><body></body></html>';
    const key = (await linkKey(w.env, w.id))!;
    const see = (k: string | null) => (row: { id: string; made_by: string; lounge_at: number | null; link_gen: number }) => canSee(w.env, row, null, k);
    expect(await sharedShell(shell, w.db, w.id, ORIGIN, '', see(null))).toBeNull();
    expect(await sharedShell(shell, w.db, w.id, ORIGIN, '', see(key))).toContain('Mine only');
  });

  it('its files stay open by name: a page plays with no origin and sends no cookie', async () => {
    const w = await world();
    expect((await w.nobody.go(`/play/${w.id}/assets/a.png`)).status).toBe(404); // none kept, not refused
  });
});

describe('a take is seen with the page it is a take of', () => {
  it('a take of a page in the Lounge plays for anyone; in Mine, each take carries its key', async () => {
    const w = await world();
    const person = (w.raw.prepare('SELECT made_by FROM pages').get() as { made_by: string }).made_by;
    const [t] = await publishPage(w.env, person, { subject: 'Banff', title: 'Second take', html: HTML, take_of: w.id });
    const take = (t as { id: string }).id;
    expect((await w.nobody.go(`/play/${take}`, { dest: 'iframe' })).status).toBe(404);
    const mine = ((await (await w.owner.go('/api/feed?tab=mine')).json()) as { pages: { id: string; takes?: { id: string; key?: string }[] }[] }).pages;
    expect(mine.find((p) => p.id === w.id)!.takes![0]!.key).toMatch(/\./);
    await w.owner.go(`/api/pages/${w.id}/lounge`, { method: 'POST', body: { on: true } });
    expect((await w.nobody.go(`/play/${take}`, { dest: 'iframe' })).status).toBe(200);
  });
});
