import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { forgetPages, pages } from '../src/page/bundle.js';
import { linkKey } from '../src/page/link.js';
import { shareCopy, copyIdOf } from '../src/page/copy.js';
import { eraseTrashed, purgeTrash, trashOf } from '../src/page/trash.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';

/*
 * Owner 2026-12-21: deleting a page puts it in the Trash for 30 days. There it plays, lists and shares
 * nowhere, its Lounge copy with it, and nothing of it is touched; brought back, it is whole under the same link. The clock
 * erases it after 30 days. An agent can put a page in the Trash and bring it back, never erase it.
 */
const ORIGIN = 'https://staging.tiffin.club', T1 = 'a'.repeat(32), T2 = 'b'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const dec = (b: Uint8Array | undefined): string => new TextDecoder().decode(b);
const png = (n: number): string => Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, n]).toString('base64');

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

type Out = { result: { tools?: { name: string; annotations: Record<string, unknown> }[]; content?: { type: string; text?: string }[]; isError?: boolean } };
async function world() {
  const { db, raw } = d1(), { r2, kept } = bucket();
  for (const p of ['p1', 'p2']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const [t, p] of [[T1, 'p1'], [T2, 'p2']] as const) raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, 'c_1', ?)").run(await sha(t), p, Date.now() + 3_600_000);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
  let n = 0;
  const as = (token: string) => async (name: string, args: unknown) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: stated(name, args) } }) }), env as never)).json()) as Out).result;
  const one = as(T1);
  const html = (id: string): string => dec(kept.get(`pages/${id}/index.html`));
  const blobs = (id: string): string[] => [...kept.keys()].filter((k) => k.startsWith(`vers/${id}/`));
  return { one, two: as(T2), kept, raw, env, db, html, blobs };
}
const said = (r: Out['result']): string => r.content![0]!.text!;
const idOf = (r: Out['result']): string => said(r).match(/id: (pg_[a-z0-9]+)/)![1]!;



const play = async (env: object, id: string, k: string): Promise<number> => (await pages(new Request(`${ORIGIN}/play/${id}?k=${encodeURIComponent(k)}`), env as never))!.status;

describe('a page\'s Trash', () => {
  it('takes a page out of every reader until it is brought back, whole, under the same link', async () => {
    const w = await world();
    const id = idOf(await w.one('publish_page', { subject: 'Tides', title: 'Low tide', html: floorPage('<p>first</p>') }));
    const k = (await linkKey(w.env, id))!;
    expect(await play(w.env, id, k)).toBe(200);
    expect(said(await w.two('delete_page', { id })).length).toBeGreaterThan(0);
    expect((await w.two('delete_page', { id })).isError).toBe(true);
    const gone = said(await w.one('delete_page', { id }));
    expect(gone).toMatch(/in the Trash/);
    expect(w.raw.prepare('SELECT deleted_by FROM pages WHERE id = ?').get(id)).toEqual({ deleted_by: 'app:Claude' });
    expect(await play(w.env, id, k)).toBe(404);
    expect((await w.one('update_page', { id, html: floorPage('<p>x</p>'), change_description: 'x' })).isError).toBe(true);
    expect((await w.one('list_page_versions', { id })).isError).toBe(true);
    expect(said(await w.one('page_status', { id }))).toMatch(/in the Trash/);
    expect(said(await w.one('my_tiffins', {}))).toMatch(new RegExp(`In the Trash: Low tide \\(${id}\\)`));
    expect(w.html(id)).toContain('first');
    expect((await w.two('restore_page', { id })).isError).toBe(true);
    expect(said(await w.one('restore_page', { id }))).toMatch(/back from the Trash/);
    expect(await play(w.env, id, k)).toBe(200);
    expect((await w.one('restore_page', { id })).isError).toBe(true);
  });

  it('a subject\'s first page going, its next take stands first; back, the page stands on its own', async () => {
    const w = await world();
    const a = idOf(await w.one('publish_page', { subject: 'Tides', title: 'A', html: floorPage() }));
    const t = (w.raw.prepare('SELECT track_id FROM pages WHERE id = ?').get(a) as { track_id: string }).track_id;
    w.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, origin, place, take_of) VALUES ('pg_b', ?, 'p1', 'B', '#000000', 1, 1, 'app', '', ?), ('pg_c', ?, 'p1', 'C', '#000000', 2, 2, 'app', '', ?)").run(t, a, t, a);
    await w.one('delete_page', { id: a });
    expect(w.raw.prepare("SELECT id, take_of FROM pages WHERE id IN ('pg_b', 'pg_c') ORDER BY id").all()).toEqual([{ id: 'pg_b', take_of: null }, { id: 'pg_c', take_of: 'pg_b' }]);
    await w.one('restore_page', { id: a });
    expect(w.raw.prepare('SELECT take_of, deleted_at FROM pages WHERE id = ?').get(a)).toEqual({ take_of: null, deleted_at: null });
  });

  it('erases a page 30 days on, its files and versions with it, and not a day sooner', async () => {
    const w = await world();
    const id = idOf(await w.one('publish_page', { subject: 'Tides', title: 'Low tide', html: floorPage('<p>first</p>') }));
    await w.one('update_page', { id, html: floorPage('<p>second</p>'), change_description: 'Second' });
    await w.one('delete_page', { id });
    const at = (w.raw.prepare('SELECT deleted_at FROM pages WHERE id = ?').get(id) as { deleted_at: number }).deleted_at;
    expect((await trashOf(w.env as never, 'p1')).map((p) => p.id)).toEqual([id]);
    expect(await purgeTrash(w.env as never, at + 29 * 86_400_000)).toBe(0);
    expect(await purgeTrash(w.env as never, at + 30 * 86_400_000)).toBe(1);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages WHERE id = ?').get(id)).toEqual({ n: 0 });
    expect([...w.kept.keys()].filter((k) => k.includes(id))).toEqual([]);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM page_versions WHERE page_id = ?').get(id)).toEqual({ n: 0 });
  });

  it('goes dark with its Lounge copy, and comes back with it', async () => {
    const w = await world();
    const id = idOf(await w.one('publish_page', { subject: 'Tides', title: 'Low tide', html: floorPage() }));
    await shareCopy(w.env as never, 'p1', id);
    const copy = await copyIdOf(id);
    await w.one('delete_page', { id });
    expect(w.raw.prepare('SELECT deleted_at IS NOT NULL AS dark FROM pages WHERE id = ?').get(copy)).toEqual({ dark: 1 });
    expect((await trashOf(w.env as never, 'p1')).map((p) => p.id)).toEqual([id]);
    await w.one('restore_page', { id });
    expect(w.raw.prepare('SELECT deleted_at FROM pages WHERE id = ?').get(copy)).toEqual({ deleted_at: null });
  });

  it('is erased at once with the account, and no agent has a way to erase a page', async () => {
    const w = await world();
    const id = idOf(await w.one('publish_page', { subject: 'Tides', title: 'Low tide', html: floorPage() }));
    await w.one('delete_page', { id });
    const tools = (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T1, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) }), w.env as never)).json()) as Out;
    expect(tools.result.tools!.map((t) => t.name).filter((n) => /erase|forever|purge/.test(n))).toEqual([]);
    expect((await pages(new Request(`${ORIGIN}/api/pages/${id}/forever`, { method: 'DELETE', headers: { authorization: 'Bearer ' + T1, 'x-tiffin': '1' } }), w.env as never))!.status).toBe(401);
    await forgetPages(w.env as never, 'p1');
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
  });

  it('keeps a page someone says endangers a child until a person has decided: its maker cannot erase it, nor the clock', async () => {
    for (const say of [
      ["INSERT INTO page_reports (page_id, reporter, reason, at) VALUES (?, 'p2', 'child', ?)", "INSERT INTO page_decisions (page_id, decision, reason, by, at) VALUES (?, 'keep', 'fine', 'desk', ?)"],
      ["INSERT INTO legal_requests (page_id, id, kind, url, says, at, due_at) VALUES (?, 'lr_1', 'child', 'u', 's', ?, 1)", "UPDATE legal_requests SET state = 'refused' WHERE page_id = ? AND at < ?"],
    ] as const) {
      const w = await world(), id = idOf(await w.one('publish_page', { subject: 'Tides', title: 'Low tide', html: floorPage() })), now = Date.now(), late = now + 31 * 86_400_000;
      await w.one('delete_page', { id });
      w.raw.prepare(say[0]).run(id, now);
      expect(await eraseTrashed(w.env as never, 'p1', id)).toEqual([{ error: 'UNDER_REVIEW' }, 409]);
      expect(await purgeTrash(w.env as never, late)).toBe(0);
      expect((await trashOf(w.env as never, 'p1'))[0]).toMatchObject({ id, held: true });
      expect(w.kept.has(`pages/${id}/index.html`)).toBe(true);
      w.raw.prepare(say[1]).run(id, now + 1);
      expect((await trashOf(w.env as never, 'p1'))[0]).not.toHaveProperty('held');
      expect(await eraseTrashed(w.env as never, 'p1', id)).toEqual([{ ok: true }, 200]);
    }
  });
});

describe('the Trash, on screen', () => {
  it('names each page with the days it has left, a way back, and asks twice before it erases', async () => {
    const { createElement } = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { TrashRow } = (await import(/* @vite-ignore */ new URL('../web/src/Trash.tsx', import.meta.url).href)) as { TrashRow: (p: Record<string, unknown>) => null };
    const now = Date.UTC(2026, 11, 21), page = { id: 'pg_a', title: 'Low tide', color: '#123456', cover: null, deletedAt: now, by: 'person', until: now + 30 * 86_400_000 };
    const row = (asking: boolean, until = page.until): string => renderToStaticMarkup(createElement(TrashRow, { page: { ...page, until }, asking, now, onBack: () => undefined, onAsk: () => undefined, onErase: () => undefined }));
    expect(row(false)).toMatch(/Erased in 30 days/);
    expect(row(false, now + 3_600_000)).toMatch(/Erased in 1 day</);
    expect(row(false)).toMatch(/aria-label="Bring back Low tide"/);
    expect(row(false)).not.toMatch(/>Delete forever</);
    expect(row(true)).toMatch(/data-asking="true"/);
    expect(row(true)).toMatch(/>Delete forever</);
    expect(row(true)).not.toMatch(/Bring back/);
    const held = renderToStaticMarkup(createElement(TrashRow, { page: { ...page, held: true }, asking: false, now, onBack: () => undefined, onAsk: () => undefined, onErase: () => undefined }));
    expect(held).toMatch(/Under review/);
    expect(held).not.toMatch(/Erased in|forever/);
  });
});
