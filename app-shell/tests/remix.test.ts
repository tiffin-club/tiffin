import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { pages } from '../src/page/bundle.js';
import { copyIdOf, madeFrom, shareCopy } from '../src/page/copy.js';
import { makerOf } from '../src/page/maker.js';
import { allowRemix, setStarter, STARTERS_SHOWN } from '../src/page/remix.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';

/*
 * Owner 2026-12-21: a template tiffin picked becomes a person's own page with one tap: its html, files
 * and data copied into a new page of theirs, uploaded through the same gate, saying where it came from. Only a starter:
 * a page in the Lounge that no one at tiffin picked is not copied.
 */
const ORIGIN = 'https://staging.tiffin.club', T1 = 'a'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const dec = (b: Uint8Array | undefined): string => new TextDecoder().decode(b);
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7]).toString('base64');

function bucket() {
  const kept = new Map<string, Uint8Array>();
  const etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return { etag: etag(k) }; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, etag: etag(k), httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => dec(o), json: async () => JSON.parse(dec(o)), body: new Blob([o]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength, etag: etag(key) })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  return { kept, r2 };
}

type Out = { result: { content?: { type: string; text?: string }[]; isError?: boolean } };
async function world() {
  const { db, raw } = d1(), { r2, kept } = bucket();
  for (const p of ['p1', 'p2']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T1), Date.now() + 3_600_000);
  raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(createHash('sha256').update('tok2tok2tok2tok2').digest('hex'), 'p2', Date.now() + 3_600_000);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
  let n = 0;
  const one = async (name: string, args: unknown) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T1, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: stated(name, args) } }) }), env as never)).json()) as Out).result;
  // The other person, in the app.
  const two = async (path: string, method = 'GET', body: object = {}) => { const r = (await pages(new Request(ORIGIN + path, { method, headers: { cookie: 'tf_sess=tok2tok2tok2tok2', 'x-tiffin': '1', 'content-type': 'application/json' }, ...(method === 'POST' ? { body: JSON.stringify(body) } : {}) }), env as never))!; return { status: r.status, body: await r.json() as Record<string, unknown> }; };
  return { one, two, raw, env, kept };
}
const said = (r: Out['result']): string => r.content![0]!.text!;
const idOf = (r: Out['result']): string => said(r).match(/id: (pg_[a-z0-9]+)/)![1]!;

describe('a template', () => {
  it('is copied whole into the person\'s own Mine, saying where it came from, and only where its maker allows it', async () => {
    const w = await world();
    const src = idOf(await w.one('publish_page', { subject: 'Tides', title: 'Tide clock', html: floorPage('<p>tide</p><img src="moon.png" alt="">'), assets: [{ name: 'moon.png', base64: png }], data: { high: '06:10' }, category: 'science' }));
    // In the Lounge, but not picked: it is not copied.
    await shareCopy(w.env, 'p1', src);
    const lounge = await copyIdOf(src);
    expect((await w.two(`/api/pages/${lounge}/remix`, 'POST')).status).toBe(404);
    expect(await setStarter(w.env.DB, lounge, true)).toEqual({ ok: true });
    // Picked, and still not copied until its maker allows it; its maker alone may say so.
    expect((await w.two(`/api/pages/${lounge}/remix`, 'POST')).status).toBe(404);
    expect((await w.two('/api/pages?in=starters')).body).toEqual({ pages: [] });
    expect((await w.two(`/api/pages/${src}/remixable`, 'POST')).status).toBe(403);
    expect(await allowRemix(w.env.DB, 'p1', lounge, true)).toBe(true);
    expect((await w.two('/api/pages?in=starters')).body.pages).toEqual([{ id: lounge, title: 'Tide clock', tiffin: 'Tides', color: expect.any(String) }]);

    const r = await w.two(`/api/pages/${lounge}/remix`, 'POST');
    expect([r.status, r.body.title]).toEqual([200, 'Tide clock']);
    const mine = r.body.id as string;
    expect(mine).not.toBe(lounge);
    const row = w.raw.prepare('SELECT made_by, remixed_from, origin, lounge_at FROM pages WHERE id = ?').get(mine);
    expect(row).toEqual({ made_by: 'p2', remixed_from: src, origin: 'person', lounge_at: null });
    expect(dec(w.kept.get(`pages/${mine}/assets/moon.png`))).toBe(dec(w.kept.get(`pages/${lounge}/assets/moon.png`)));
    expect(JSON.parse(dec(w.kept.get(`pages/${mine}/data.json`)))).toEqual({ high: '06:10' });
    expect(dec(w.kept.get(`pages/${mine}/index.html`))).toContain('<p>tide</p>');
    // Its history starts with where it came from, uploaded by the person; the template is as it was.
    expect(w.raw.prepare('SELECT version, by, message FROM page_versions WHERE page_id = ?').all(mine)).toEqual([{ version: 1, by: 'person', message: 'Spin-off of Tide clock' }]);
    expect(w.raw.prepare('SELECT line FROM page_changes WHERE page_id = ?').all(mine)).toEqual([{ line: 'Spin-off of Tide clock' }]);
    expect(w.raw.prepare('SELECT made_by FROM pages WHERE id = ?').get(lounge)).toEqual({ made_by: 'p1' });
    // Its Details say so, to anyone.
    const k = (await w.two(`/api/pages/${mine}/details`)).body;
    expect(k.remixedFrom).toEqual({ id: src, title: 'Tide clock' });
  });

  it('carries the credits of the work it was made from, hand after hand, and nothing else said beside it', async () => {
    const w = await world(), attribution = 'Recordings: iNaturalist (CC BY)';
    const src = idOf(await w.one('publish_page', { subject: 'Tides', title: 'Tide clock', html: floorPage('<p>tide</p>'), provenance: { attribution, sponsor: 'Loom House', disclosure: 'Paid for by Loom House' }, commerce: { product: 'Clock' }, for_whom: 'someone at sea' }));
    await allowRemix(w.env.DB, 'p1', src, true);
    await shareCopy(w.env, 'p1', src);
    const mine = (await w.two(`/api/pages/${await copyIdOf(src)}/remix`, 'POST')).body.id as string;
    expect((await w.two(`/api/pages/${mine}/details`)).body).toMatchObject({ provenance: { attribution } });
    expect(w.raw.prepare('SELECT commerce, provenance, for_whom FROM page_terms WHERE page_id = ?').get(mine)).toEqual({ commerce: null, provenance: JSON.stringify({ attribution }), for_whom: null });
    await allowRemix(w.env.DB, 'p2', mine, true);
    await shareCopy(w.env, 'p2', mine);
    const next = idOf(await w.one('copy_template', { page: await copyIdOf(mine) }));
    expect(w.raw.prepare('SELECT provenance FROM page_terms WHERE page_id = ?').get(next)).toEqual({ provenance: JSON.stringify({ attribution }) });
  });

  it('is counted for its maker as works other people made from it and showed, never as saves, their own or private ones', async () => {
    const w = await world(), page = async (title: string) => idOf(await w.one('publish_page', { subject: 'Tides', title, html: floorPage(`<p>${title}</p>`) }));
    const src = await page('Tide clock');
    await allowRemix(w.env.DB, 'p1', src, true);
    await shareCopy(w.env, 'p1', src);
    const lounge = await copyIdOf(src), count = async () => [(await madeFrom(w.env.DB, [src])).get(src) ?? 0, (await makerOf(w.env.DB, lounge))!.remixes];
    w.raw.prepare("INSERT INTO kept_pages (person_id, page_id, at) VALUES ('p2', ?, 1)").run(lounge);
    expect(await count()).toEqual([0, 0]);
    // Their own from it is not counted, and p2's is told to nobody until p2 shows it.
    await shareCopy(w.env, 'p1', idOf(await w.one('copy_template', { page: src })));
    const mine = (await w.two(`/api/pages/${lounge}/remix`, 'POST')).body.id as string;
    expect(await count()).toEqual([0, 0]);
    await shareCopy(w.env, 'p2', mine);
    expect(await count()).toEqual([1, 1]);
    w.raw.prepare('UPDATE pages SET lounge_at = NULL WHERE id = ?').run(await copyIdOf(mine));
    expect(await count()).toEqual([0, 0]);
  });

  it('is let by the upload that says spin_off, and by an app whose older list says branch or remix', async () => {
    const w = await world(), may = (id: string) => (w.raw.prepare('SELECT remix_ok FROM pages WHERE id = ?').get(id) as { remix_ok: number }).remix_ok;
    const put = async (more: object) => idOf(await w.one('publish_page', { subject: 'Tides', title: `T ${JSON.stringify(more)}`, html: floorPage(`<p>${JSON.stringify(more).length}</p>`), ...more }));
    expect([may(await put({ spin_off: true })), may(await put({ branch: true })), may(await put({ remix: true })), may(await put({ spin_off: false, branch: true })), may(await put({}))]).toEqual([1, 1, 1, 0, 0]);
    const id = await put({ spin_off: true, lounge: false });
    await w.one('update_page', { id, html: floorPage('<p>changed</p>'), change_description: 'c', spin_off: false });
    expect(may(id)).toBe(0);
  });

  it('is copied by the person\'s agent too (copy_template), into a private page of their own, the same way', async () => {
    const w = await world();
    const src = idOf(await w.one('publish_page', { subject: 'Tides', title: 'Tide clock', html: floorPage('<p>tide</p>') }));
    expect((await w.one('copy_template', { page: src })).isError).toBe(true);
    await setStarter(w.env.DB, src, true);
    await allowRemix(w.env.DB, 'p1', src, true);
    const r = await w.one('copy_template', { page: src }), mine = idOf(r);
    expect([r.isError, mine === src]).toEqual([undefined, false]);
    expect(w.raw.prepare('SELECT made_by, remixed_from, lounge_at FROM pages WHERE id = ?').get(mine)).toEqual({ made_by: 'p1', remixed_from: src, lounge_at: null });
    expect(dec(w.kept.get(`pages/${mine}/index.html`))).toContain('<p>tide</p>');
  });

  it('is listed while it is up, in the order picked, at most eight, and goes when its page goes', async () => {
    const w = await world();
    const ids: string[] = [];
    for (let i = 0; i < STARTERS_SHOWN + 2; i++) { const id = idOf(await w.one('publish_page', { subject: 'Many', title: `T${i}`, html: floorPage(`<p>${i}</p>`) })); ids.push(id); await setStarter(w.env.DB, id, true, 100 - i); await allowRemix(w.env.DB, 'p1', id, true); }
    const listed = ((await w.two('/api/pages?in=starters')).body.pages as { title: string }[]).map((p) => p.title);
    expect(listed).toEqual(['T9', 'T8', 'T7', 'T6', 'T5', 'T4', 'T3', 'T2']);
    await w.one('delete_page', { id: ids[9] });
    expect(((await w.two('/api/pages?in=starters')).body.pages as { title: string }[])[0]!.title).toBe('T8');
    expect((await w.two(`/api/pages/${ids[9]}/remix`, 'POST')).status).toBe(404);
    await setStarter(w.env.DB, ids[8], false);
    expect(((await w.two('/api/pages?in=starters')).body.pages as { title: string }[]).map((p) => p.title)).not.toContain('T8');
  });

  it('asks its maker about remixes once, as it first goes to the Lounge, and never where they have said', async () => {
    const w = await world();
    const page = async (title: string): Promise<string> => { const id = idOf(await w.one('publish_page', { subject: 'Tides', title, html: floorPage(`<p>${title}</p>`) })); w.raw.prepare("UPDATE pages SET made_by = 'p2' WHERE id = ?").run(id); return id; };
    const send = async (id: string, body: object) => (await w.two(`/api/pages/${id}/lounge`, 'POST', body)).body;
    const a = await page('A'), b = await page('B');
    // An undo, or an app that cannot ask, does not use up the one asking.
    expect(await send(a, { on: true })).toEqual({ ok: true, lounge: 'in' });
    expect(await send(a, { on: true, ask: true })).toEqual({ ok: true, lounge: 'in', askRemix: true });
    expect(await send(a, { on: true, ask: true })).toEqual({ ok: true, lounge: 'in' });
    expect((await w.two(`/api/pages/${a}/details`)).body.allowRemix).toBe(false);
    await allowRemix(w.env.DB, 'p2', b, false);
    expect(await send(b, { on: true, ask: true })).toEqual({ ok: true, lounge: 'in' });
  });
});
