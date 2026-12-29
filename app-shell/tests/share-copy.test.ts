import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { pages, publishPage } from '../src/page/bundle.js';
import { copyIdOf } from '../src/page/copy.js';
import { sharedShell } from '../src/page/share.js';
import { stores } from '../src/store/routes.js';
import { magazinesOf } from '../web/src/magazine.js';
import { d1 } from './d1.js';

/*
 * Owner 12-18 (VC Lounge, S5): Share from Mine is one action. It sends a copy of the page to the Lounge, and the link
 * that goes out opens that copy, with no key (production has no VAULT_SECRET, so keyed links never opened there).
 */
const ORIGIN = 'https://staging.tiffin.club';
const HTML = '<!doctype html><html><head><title>t</title></head><body><h1>Banff</h1></body></html>';

function r2() {
  const kept = new Map<string, { v: string; type?: string }>();
  const text = (v: unknown): string => (typeof v === 'string' ? v : v instanceof ArrayBuffer ? new TextDecoder().decode(v) : '');
  return {
    kept,
    r2: {
      put: async (k: string, v: unknown, o?: { httpMetadata?: { contentType?: string } }) => { kept.set(k, { v: text(v), type: o?.httpMetadata?.contentType }); return {}; },
      get: async (k: string) => { const o = kept.get(k); return o ? { text: async () => o.v, arrayBuffer: async () => new TextEncoder().encode(o.v).buffer, body: o.v, size: o.v.length, httpMetadata: { contentType: o.type } } : null; },
      head: async () => null,
      list: async ({ prefix }: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })), truncated: false }),
      delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
    } as unknown as R2Bucket,
  };
}

async function world() {
  const shared = d1(), bucket = r2(), env = { DB: shared.db, R2: bucket.r2, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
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
  await owner.join(); await stranger.join();
  const person = (shared.raw.prepare('SELECT id FROM people ORDER BY rowid LIMIT 1').get() as { id: string }).id;
  const [made] = await publishPage(env, person, { subject: 'Banff', title: 'Banff today', html: HTML });
  return { env, bucket, owner, stranger, nobody, id: (made as { id: string }).id, raw: shared.raw, db: shared.db };
}
const feed = async (go: (p: string) => Promise<Response>, tab: string) => ((await (await go(`/api/feed?tab=${tab}`)).json()) as { pages: { id: string; copy?: string }[] }).pages;

describe('a Lounge copy (made by Share before the upload pivot) still plays, lists and goes with its page', () => {
  it('names the copy in Mine before the tap, and the tap puts it in the Lounge, playable by anyone', async () => {
    const w = await world();
    const copy = await copyIdOf(w.id);
    expect(copy).toMatch(/^pg_[a-z0-9]{20}$/);
    expect(await copyIdOf(w.id)).toBe(copy);
    // Since the upload pivot (D7) Mine no longer names the copy: Share sends the page's own link, and the Lounge is the owner's choice.
    expect((await feed(w.owner.go, 'mine')).find((p) => p.id === w.id)?.copy).toBeUndefined();
    // Before the tap, the copy is nowhere.
    expect((await w.nobody.go(`/api/pages/${copy}`)).status).toBe(404);
    expect((await w.stranger.go(`/api/pages/${w.id}/share`, { method: 'POST', body: {} })).status).toBe(403);
    const r = await w.owner.go(`/api/pages/${w.id}/share`, { method: 'POST', body: {} });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ id: copy });
    expect((await w.nobody.go(`/play/${copy}`, { dest: 'iframe' })).status).toBe(200);
    expect(await (await w.nobody.go(`/play/${copy}`, { dest: 'iframe' })).text()).toContain('<h1>Banff</h1>');
    expect((await feed(w.nobody.go, 'lounge')).map((p) => p.id)).toContain(copy);
    // The original stays the owner's: still private, and Mine lists it once, not its copy.
    expect((await w.nobody.go(`/api/pages/${w.id}`)).status).toBe(403);
    expect((await feed(w.owner.go, 'mine')).map((p) => p.id)).toEqual([w.id]);
    // Shared again: the same copy, not a second one.
    await w.owner.go(`/api/pages/${w.id}/share`, { method: 'POST', body: {} });
    expect((w.raw.prepare("SELECT COUNT(*) AS n FROM pages WHERE origin = 'share'").get() as { n: number }).n).toBe(1);
  });

  it('its link preview names the copy, with no key, and the copy goes when the page is deleted', async () => {
    const w = await world();
    const copy = await copyIdOf(w.id);
    await w.owner.go(`/api/pages/${w.id}/share`, { method: 'POST', body: {} });
    const shell = '<html><head><meta property="og:title" content="tiffin"></head><body></body></html>';
    const tagged = await sharedShell(shell, w.db, copy, ORIGIN, '', async (row) => row.lounge_at !== null);
    expect(tagged).toContain(`<meta property="og:url" content="${ORIGIN}/?p=${copy}">`);
    expect(tagged).toContain('<meta property="og:title" content="Banff today">');
    expect((await w.owner.go(`/api/pages/${w.id}`, { method: 'DELETE' })).status).toBe(200);
    expect((await w.nobody.go(`/api/pages/${copy}`)).status).toBe(404);
    expect((await w.owner.go(`/api/pages/${w.id}/forever`, { method: 'DELETE' })).status).toBe(200);
    expect([...w.bucket.kept.keys()].some((k) => k.startsWith(`pages/${copy}/`))).toBe(false);
  });

  it('the app shares the page\'s own keyed link, and sends no copy to the Lounge (D7)', async () => {
    const { linkOf } = await import('../web/src/stand.js');
    expect(linkOf('https://x', { id: 'pg_a', key: 'g1.def' })).toBe('https://x/?p=pg_a&k=g1.def');
    const { readFileSync } = await import('node:fs');
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).not.toMatch(/shareCopy/);
  });
});

/*
 * A tiffin's chapters stand in the order they were made (CONTEXT.md Chapter). A copy is a row of its own, written when its
 * page was first shared: read by that, a second chapter shared before the first came first to everyone but its maker.
 */
describe('a Lounge copy stands where the page it was copied from does', () => {
  const two = async () => {
    const w = await world(), tr = (w.raw.prepare('SELECT track_id AS tr FROM pages WHERE id = ?').get(w.id) as { tr: string }).tr;
    const person = (w.raw.prepare('SELECT made_by AS p FROM pages WHERE id = ?').get(w.id) as { p: string }).p;
    const next = ((await publishPage(w.env, person, { tiffin: tr, title: 'Banff tomorrow', html: HTML.replace('Banff</h1>', 'Tomorrow</h1>') }))[0] as { id: string }).id;
    w.raw.prepare('UPDATE pages SET made_at = 1000 WHERE id = ?').run(w.id); w.raw.prepare('UPDATE pages SET made_at = 2000 WHERE id = ?').run(next);
    // The second is shared before the first.
    for (const id of [next, w.id]) expect((await w.owner.go(`/api/pages/${id}/share`, { method: 'POST', body: {} })).status).toBe(200);
    for (const [at, id] of [[5000, next], [6000, w.id]] as const) w.raw.prepare('UPDATE pages SET made_at = ? WHERE id = ?').run(at, await copyIdOf(id));
    return { ...w, tr, first: await copyIdOf(w.id), second: await copyIdOf(next) };
  };
  it('in its tiffin laid out, to anyone', async () => {
    const w = await two(), read = async (go: typeof w.owner.go) => ((await (await go(`/api/tiffins/${w.tr}/chapters`)).json()) as { chapters: { title: string; made: number }[] }).chapters.map((c) => [c.title, c.made]);
    expect(await read(w.stranger.go)).toEqual([['Banff today', 1000], ['Banff tomorrow', 2000]]);
    expect(await read(w.owner.go)).toEqual([['Banff today', 1000], ['Banff tomorrow', 2000]]);
  });
  it('in the Lounge, which still lists the latest sent first and turns a tiffin by when each was made', async () => {
    const w = await two(), sent = (await feed(w.nobody.go, 'lounge')) as unknown as { id: string; tiffin: string; tr: string; made: number }[];
    expect(new Map(sent.map((p) => [p.id, p.made]))).toEqual(new Map([[w.first, 1000], [w.second, 2000]]));
    expect(magazinesOf(sent)[0]!.chapters.map((c) => c.id)).toEqual([w.first, w.second]);
  });
  it('in the Mine of someone who saved it', async () => {
    const w = await two();
    expect((await w.stranger.go(`/api/tiffins/${w.tr}/save`, { method: 'POST' })).status).toBe(200);
    const [cover] = ((await (await w.stranger.go('/api/mine/tiffins')).json()) as { tiffins: { id: string; at: number; count: number; line: { id: string }[] }[] }).tiffins;
    expect(cover!.line.map((c) => c.id)).toEqual([w.first, w.second]);
    expect([cover!.id, cover!.at, cover!.count]).toEqual([w.first, 1, 2]);
  });
  it('by its own time where the page it was copied from is not known', async () => {
    const w = await two();
    w.raw.prepare("UPDATE pages SET copy_of = NULL WHERE origin = 'share'").run();
    const theirs = ((await (await w.stranger.go(`/api/tiffins/${w.tr}/chapters`)).json()) as { chapters: { made: number }[] }).chapters;
    expect(theirs.map((c) => c.made)).toEqual([5000, 6000]);
  });
});
