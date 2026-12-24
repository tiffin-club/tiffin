import { describe, expect, it } from 'vitest';
import { erasePage, publishPage, updatePage } from '../src/page/bundle.js';
import { detailsOf } from '../src/page/views.js';
import { mcp } from '../src/connector/mcp.js';
import { sha } from '../src/connector/oauth.js';
import { termsOf } from '../src/page/terms.js';
import { d1 } from './d1.js';

/*
 * What an upload says of a page beside the page (owner 2026-12-24): what it sells and whose work and money is in it are
 * said in its Details; the brief it was made to is kept for its owner's own agent and shown to nobody.
 */
const ORIGIN = 'https://staging.tiffin.club', T = 't'.repeat(32);
const HTML = '<!doctype html><html><head><title>t</title></head><body><h1>Linen</h1><a href="https://example.com/x">source</a></body></html>';
const BRIEF = 'someone packing tonight for a week of heat';
const COMMERCE = { product: 'Linen shirt', price: 120, currency: 'usd', url: 'https://shop.example.com/linen' };
const PROVENANCE = { sponsor: 'Loom House', attribution: 'Photographs: Loom House, by permission', disclosure: 'Links earn a commission' };

function r2() {
  const kept = new Map<string, Uint8Array>(), bytes = (v: unknown): Uint8Array => (typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v as ArrayBuffer));
  return { put: async (k: string, v: unknown) => { kept.set(k, bytes(v)); return {}; }, head: async () => null,
    get: async (k: string) => { const v = kept.get(k); return v ? { text: async () => new TextDecoder().decode(v), arrayBuffer: async () => v.slice().buffer, body: v, size: v.length } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: 1 })), truncated: false }), delete: async (k: string | string[]) => { for (const x of [k].flat()) kept.delete(x); } } as never;
}
async function world() {
  const { db, raw } = d1(), env = { DB: db, R2: r2(), APP_ORIGIN: ORIGIN } as never as Parameters<typeof publishPage>[0];
  for (const p of ['pA', 'pB']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude Code', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family) VALUES (?, 'access', 'pA', 'c_1', ?, 'f')").run(await sha(T), Date.now() + 1e9);
  const call = async (name: string, args: unknown): Promise<string> => JSON.stringify(await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: `Bearer ${T}`, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env as never)).json());
  const page = async (id: string) => (await db.prepare('SELECT * FROM pages WHERE id = ?').bind(id).first()) as never;
  return { env, raw, call, details: async (id: string, asker: string | null) => detailsOf(env as never, await page(id), asker) };
}
const PAGE = { subject: 'Summer linen', title: 'Linen', html: HTML, for_whom: BRIEF, commerce: COMMERCE, provenance: PROVENANCE };
const idOf = (r: unknown): string => (r as [{ id: string }])[0].id;

describe('what an upload says of a page beside the page', () => {
  it('is said in its Details to anyone, the brief to nobody, its owner included', async () => {
    const w = await world(), id = idOf(await publishPage(w.env, 'pA', PAGE, fetch, 'app:Claude'));
    for (const asker of [null, 'pB', 'pA']) {
      const d = await w.details(id, asker);
      expect(d.commerce).toEqual({ ...COMMERCE, currency: 'USD' });
      expect(d.provenance).toEqual(PROVENANCE);
      expect(JSON.stringify(d)).not.toContain('packing');
    }
  });
  it('keeps the brief out of the upload\'s own answer and every list, and gives it to its owner\'s agent with the source', async () => {
    const w = await world(), said = JSON.stringify(await publishPage(w.env, 'pA', { ...PAGE, lounge: true }, fetch, 'app:Claude')), id = (JSON.parse(said) as [{ id: string }])[0].id;
    expect(said).not.toContain('packing');
    for (const [name, args] of [['find_in_lounge', { about: 'linen' }], ['my_tiffins', {}], ['tiffin_pages', { tiffin: (w.raw.prepare('SELECT track_id AS t FROM pages WHERE id = ?').get(id) as { t: string }).t }]] as const) {
      const list = await w.call(name, args);
      expect(list).toContain(name === 'my_tiffins' ? 'Summer linen' : id);
      expect(list).not.toContain('packing tonight');
    }
    expect(await w.call('get_page_source', { id })).toContain(`shown to nobody): ${BRIEF}`);
  });
  it('an update changes what it names, keeps what it leaves out, and lets go of what it sends as null', async () => {
    const w = await world(), id = idOf(await publishPage(w.env, 'pA', PAGE, fetch, 'app:Claude'));
    await updatePage(w.env, 'pA', id, { html: HTML.replace('Linen', 'Linen II'), commerce: { ...COMMERCE, price: 90 } });
    expect(await w.details(id, null)).toMatchObject({ commerce: { price: 90 }, provenance: PROVENANCE });
    await updatePage(w.env, 'pA', id, { html: HTML.replace('Linen', 'Linen III'), commerce: null, for_whom: null });
    expect((await w.details(id, null)).commerce).toBeUndefined();
    expect(w.raw.prepare('SELECT for_whom FROM page_terms').get()).toEqual({ for_whom: null });
    await erasePage(w.env, 'pA', id);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM page_terms').get()).toEqual({ n: 0 });
  });
  it('refuses a price with no currency, an address that is not https, and an empty provenance, before anything is kept', async () => {
    const bad: [Record<string, unknown>, string][] = [[{ commerce: { product: 'x', price: 3 } }, 'BAD_COMMERCE'], [{ commerce: { product: 'x', url: 'javascript:alert(1)' } }, 'BAD_COMMERCE'], [{ commerce: { price: 3, currency: 'USD' } }, 'BAD_COMMERCE'],
      [{ provenance: {} }, 'BAD_PROVENANCE'], [{ for_whom: 'x'.repeat(301) }, 'BAD_FOR_WHOM']];
    for (const [b, error] of bad) expect(termsOf(b)).toEqual({ error });
    const w = await world();
    expect((await publishPage(w.env, 'pA', { ...PAGE, commerce: { product: 'x', price: 3 } }))[0]).toEqual({ error: 'BAD_COMMERCE' });
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
    expect(termsOf({ commerce: JSON.stringify(COMMERCE) })).toMatchObject({ commerce: { product: 'Linen shirt' } });
  });
  it('asks for the moment a page serves, never for a label of who a person is', async () => {
    const w = await world();
    const r = JSON.stringify(await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: `Bearer ${T}`, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) }), w.env as never)).json());
    expect(r).toMatch(/never a label of who a person is/);
    expect(r).not.toContain('luxury buyers');
  });
});
