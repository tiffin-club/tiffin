import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { recordGate } from '../src/page/meta.js';
import { handleOf, pointed } from '../src/page/node.js';
import { keepShot, latest, shaOf } from '../src/page/versions.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';
import { pressKeep } from './press-keep.js';

/* One version of a page, pointed at in one line (pg_x@3): what its maker's own app is told by it, and what nobody else is. */
const ORIGIN = 'https://staging.tiffin.club';
type Said = { text: string; content: { type: string; text?: string; data?: string; mimeType?: string }[]; node: Record<string, unknown>; isError?: boolean };

function bucket() {
  const kept = new Map<string, Uint8Array>(), etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : new TextEncoder().encode(String(v))); return { etag: etag(k) }; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, etag: etag(k), httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => new TextDecoder().decode(o), body: o } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength, etag: etag(key) })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  return { r2 };
}

async function world() {
  const { db, raw } = d1(), { r2 } = bucket(), env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  const tokens: Record<string, string> = { me: 'a'.repeat(32), other: 'b'.repeat(32) };
  for (const [p, t] of Object.entries(tokens)) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, 'c_1', ?)").run(await shaOf(t), p, Date.now() + 3_600_000);
  }
  const as = (who: string) => async (name: string, args: unknown): Promise<Said> => {
    const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + tokens[who], 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env as never);
    const { result } = (await r.json()) as { result: { content: Said['content']; structuredContent?: Record<string, unknown>; isError?: boolean } };
    return { text: result.content.map((c) => c.text ?? '').join('\n'), content: result.content, node: result.structuredContent ?? {}, isError: result.isError };
  };
  const me = as('me');
  const id = /id: (pg_[a-z0-9]+)/.exec((await me('publish_page', { subject: 'Tides', title: 'Low tide', html: floorPage('<p>first</p>'), assets: [{ name: 'app.js', base64: btoa('one()') }], data: { tide: 1 } })).text)![1]!;
  await me('update_page', { id, html: floorPage('<p>second</p>'), assets: [{ name: 'app.js', base64: btoa('two()') }], data: { tide: 2 }, change_description: 'Friday added' }); await pressKeep(env, id);
  return { env, raw, me, other: as('other'), id };
}

describe('a version pointed at in one line', () => {
  it('is the page\'s id and the number, and nothing else reads as one', () => {
    expect(pointed(handleOf('pg_1a2b', 3))).toEqual({ page: 'pg_1a2b', version: 3 });
    for (const no of ['pg_1a2b', 'pg_1a2b@', 'pg_1a2b@0', 'pg_1a2b@-1', 'pg_1a2b@3&k=x', 'tr_1a2b@3', '', null, 3]) expect(pointed(no)).toBeNull();
  });

  it('is told with its page, its number, its line on what changed, and what it came from', async () => {
    const w = await world();
    const two = await w.me('get_page_version', { id: `${w.id}@2` });
    expect(two.node).toMatchObject({ page_id: w.id, version: 2, handle: `${w.id}@2`, current: true, changed: 'Friday added', by: 'app:Claude', parent_page_id: null });
    expect(two.text).toContain(`page_id: ${w.id}, version: 2`);
    expect((await w.me('get_page_version', { id: w.id })).node).toEqual(two.node); // no number: the page as it is now
    expect((await w.me('get_page_version', { id: w.id, version: 1 })).node).toMatchObject({ version: 1, current: false, gates: null });
    expect((await w.me('get_page_version', { id: `${w.id}@9` })).isError).toBe(true);
  });

  it('carries its picture, the one shot of it and not of another', async () => {
    const w = await world(), jpg = new Uint8Array([0xff, 0xd8, 0xff, 7]);
    expect((await w.me('get_page_version', { id: `${w.id}@1` })).content).toHaveLength(1);
    const first = (w.raw.prepare('SELECT html_sha FROM page_versions WHERE page_id = ? AND version = 1').get(w.id) as { html_sha: string }).html_sha;
    await keepShot(w.env, w.id, first, jpg);
    expect((await w.me('get_page_version', { id: `${w.id}@1` })).content[1]).toEqual({ type: 'image', data: btoa(String.fromCharCode(...jpg)), mimeType: 'image/jpeg' });
    expect((await w.me('get_page_version', { id: `${w.id}@2` })).content).toHaveLength(1);
  });

  it('says the gates for the page as it is now alone, and never those of an earlier html', async () => {
    const w = await world(), now = (await latest(w.env.DB, w.id))!.at, gates = { g1: 'pass', g2: 'pass', g3: 'fail', g4: 'unchecked', g5: 'pass', says: [] } as const;
    const read = async (v: number): Promise<unknown> => (await w.me('get_page_version', { id: `${w.id}@${v}` })).node.gates;
    w.raw.prepare('UPDATE page_versions SET at = ? WHERE page_id = ? AND version = 1').run(now - 60_000, w.id);
    w.raw.prepare('UPDATE page_meta SET unchecked = NULL WHERE page_id = ?').run(w.id);
    await recordGate(w.env.DB, w.id, { ...gates, says: [], at: now - 120_000 });
    expect(await read(2)).toBeNull();
    await recordGate(w.env.DB, w.id, { ...gates, says: [], at: now });
    expect(await read(2)).toEqual({ g1: 'pass', g2: 'pass', g3: 'fail', g4: 'unchecked', g5: 'pass' });
    expect(await read(1)).toBeNull();
    w.raw.prepare('UPDATE page_meta SET unchecked = 1 WHERE page_id = ?').run(w.id);
    expect(await read(2)).toBeNull();
  });

  it('names the work it is a spin-off of only while the person may know it', async () => {
    const w = await world();
    const theirs = /id: (pg_[a-z0-9]+)/.exec((await w.other('publish_page', { subject: 'Sea', title: 'High tide', html: floorPage('<p>theirs, and quite another page</p>') })).text)![1]!;
    w.raw.prepare('UPDATE pages SET remixed_from = ? WHERE id = ?').run(theirs, w.id);
    expect((await w.me('get_page_version', { id: `${w.id}@2` })).node.parent_page_id).toBeNull();
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(theirs);
    expect((await w.me('get_page_version', { id: `${w.id}@2` })).node).toMatchObject({ parent_page_id: theirs, parent_title: 'High tide' });
  });

  it('is read as it then was: its html, its files and its data', async () => {
    const w = await world(), one = { id: `${w.id}@1` };
    const html = await w.me('get_page_source', one);
    expect(html.content[1]!.text).toContain('<p>first</p>');
    expect(html.content[0]!.text).toMatch(/app\.js, another now/);
    expect(html.content[0]!.text).toContain(`update_page with id ${w.id}`);
    expect((await w.me('get_page_source', { ...one, file: 'app.js' })).content[1]!.text).toBe('one()');
    expect(JSON.parse((await w.me('get_page_source', { ...one, file: 'data' })).content[1]!.text!)).toEqual({ tide: 1 });
    expect((await w.me('get_page_source', { id: `${w.id}@2` })).content[1]!.text).toContain('<p>second</p>');
    expect((await w.me('get_page_source', { ...one, file: 'none.js' })).isError).toBe(true);
    expect((await w.me('get_page_source', { id: `${w.id}@9` })).isError).toBe(true);
  });

  it('brings that version back where the person asks for it', async () => {
    const w = await world();
    expect((await w.me('revert_page', { id: `${w.id}@1` })).isError).toBeFalsy();
    expect((await w.me('get_page_source', { id: w.id })).content[1]!.text).toContain('<p>first</p>');
  });

  it('shows a journal page to no app its person did not let read the journal', async () => {
    const w = await world();
    w.raw.prepare("UPDATE pages SET origin = 'journal' WHERE id = ?").run(w.id);
    expect((await w.me('get_page_version', { id: `${w.id}@2` })).isError).toBeFalsy(); // it was let read it
    w.raw.prepare("UPDATE app_tokens SET scope = 'pages:create pages:edit' WHERE person_id = 'me'").run();
    for (const name of ['get_page_version', 'get_page_source']) expect((await w.me(name, { id: `${w.id}@2` })).text, name).toMatch(/did not let this app/);
  });

  it('tells nobody else a thing', async () => {
    const w = await world();
    for (const name of ['get_page_version', 'get_page_source', 'revert_page', 'list_page_versions']) {
      const r = await w.other(name, { id: `${w.id}@1` });
      expect(r.isError, name).toBe(true);
      expect(r.text, name).not.toMatch(/Low tide|first|Friday/);
    }
  });
});
