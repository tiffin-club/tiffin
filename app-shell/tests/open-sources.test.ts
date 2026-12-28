import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { DIRECTIVES_TEXT, OPEN_SOURCE_DIRECTIVE } from '../src/connector/directives.js';
import { mcp } from '../src/connector/mcp.js';
import { skillText } from '../src/connector/skill.js';
import { erasePage, pages, publishPage, updatePage } from '../src/page/bundle.js';
import { mergeOpenSource, sourceKey } from '../src/page/opensource.js';
import { allowRemix } from '../src/page/remix.js';
import { termsOf, type OpenSource } from '../src/page/terms.js';
import { detailsOf } from '../src/page/views.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * Owner 2026-12-28: a page says which open source it stands on — each project's name, repository and licence — and a
 * spin-off keeps the list of the page it came from, merged by address with what its own says. The list is JSON beside
 * what the page says of itself (page_terms.open_source) and, one row a project by its address in lower case, in
 * page_open_sources: a page is found by what it is built with (the reverse index).
 */
const ORIGIN = 'https://staging.tiffin.club', TOKEN: Record<string, string> = { ana: 'a'.repeat(32), ben: 'b'.repeat(32) };
const COOKIE = (p: string): string => (p + 'cookiecookiecookie').slice(0, 16);
const THREE: OpenSource = { name: 'three.js', url: 'https://github.com/mrdoob/three.js', license: 'MIT' };
const D3: OpenSource = { name: 'd3', url: 'https://github.com/d3/d3', license: 'ISC' };
const OWN: OpenSource = { name: 'Paper.js', url: 'https://github.com/paperjs/paper.js', license: 'MIT' };
const OTHER: OpenSource = { name: 'Rapier', url: 'https://github.com/dimforge/rapier.js', license: 'Apache-2.0' };

function r2() {
  const kept = new Map<string, Uint8Array>(), bytes = (v: unknown): Uint8Array => (typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v as ArrayBuffer)), etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  return { put: async (k: string, v: unknown) => { kept.set(k, bytes(v)); return { etag: etag(k) }; }, head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.length } : null),
    get: async (k: string) => { const v = kept.get(k); return v ? { text: async () => new TextDecoder().decode(v), json: async () => JSON.parse(new TextDecoder().decode(v)) as unknown, arrayBuffer: async () => v.slice().buffer, body: new Blob([v as never]).stream(), size: v.length, etag: etag(k), httpMetadata: {} } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.length, etag: etag(key) })), truncated: false }), delete: async (k: string | string[]) => { for (const x of [k].flat()) kept.delete(x); } } as never;
}
type Out = { text: string; structured?: Record<string, unknown>; isError?: boolean };
async function world() {
  const { db, raw } = d1(), env = { DB: db, R2: r2(), APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) } as never as Parameters<typeof publishPage>[0] & { DB: D1Database; R2: R2Bucket };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const p of ['ana', 'ben']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family) VALUES (?, 'access', ?, 'c_1', ?, ?)").run(await sha(TOKEN[p]!), p, Date.now() + 1e9, p);
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(await sha(COOKIE(p)), p, Date.now() + 1e9);
  }
  let n = 0;
  const call = async (who: string, name: string, args: unknown): Promise<Out> => {
    const r = await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: `Bearer ${TOKEN[who]}`, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: args } }) }), env as never)).json() as { result: { content?: { type: string; text?: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean } };
    return { text: (r.result.content ?? []).map((c) => c.text ?? '').join('\n'), ...(r.result.structuredContent ? { structured: r.result.structuredContent } : {}), ...(r.result.isError ? { isError: true } : {}) };
  };
  const get = async (who: string, path: string): Promise<{ status: number; body: Record<string, unknown> }> => { const r = (await pages(new Request(ORIGIN + path, { headers: { cookie: 'tf_sess=' + COOKIE(who) } }), env))!; return { status: r.status, body: await r.json() as Record<string, unknown> }; };
  const details = async (id: string, asker: string | null) => detailsOf(env as never, (await db.prepare('SELECT * FROM pages WHERE id = ?').bind(id).first()) as never, asker);
  const index = (id: string) => raw.prepare('SELECT url, name, license, pos FROM page_open_sources WHERE page_id = ? ORDER BY pos').all(id) as { url: string; name: string; license: string | null; pos: number }[];
  let k = 0;
  const put = async (who: string, more: object = {}): Promise<string> => ((await publishPage(env, who, { subject: 'Harbour', title: `Harbour ${++k}`, html: floorPage(`<p>harbour ${k}</p>`), ...more }, fetch, 'app:Claude')) as unknown as [{ id: string }])[0].id;
  return { env, db, raw, call, get, details, index, put };
}
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

describe('a spin-off list merged by address', () => {
  it('keeps the list of the page it came from under its own: same address updated in place, a new one at the end', () => {
    expect(mergeOpenSource([THREE, D3], [{ ...D3, license: 'Apache-2.0' }, OWN])).toEqual([THREE, { ...D3, license: 'Apache-2.0' }, OWN]);
    expect(mergeOpenSource([], [THREE])).toEqual([THREE]);
    expect(mergeOpenSource([THREE], [])).toEqual([THREE]);
    // GitHub reads an address in either case: one project.
    expect(sourceKey('https://github.com/MrDoob/Three.js')).toBe(THREE.url);
    expect(mergeOpenSource([THREE], [{ name: 'Three', url: 'https://github.com/MrDoob/Three.js' }])).toEqual([{ name: 'Three', url: 'https://github.com/MrDoob/Three.js' }]);
  });
  it('an open_source on a page of its own takes the place of the one before; on a spin-off it merges by address', async () => {
    const w = await world(), id = await w.put('ana', { open_source: [THREE, D3] });
    await updatePage(w.env, 'ana', id, { html: floorPage('<p>dawn</p>'), change_description: 'Dawn', open_source: [OWN] });
    expect((await w.details(id, null)).openSource).toEqual([OWN]);
    expect(w.index(id)).toEqual([{ url: OWN.url, name: OWN.name, license: OWN.license ?? null, pos: 0 }]);
    // A change that names none keeps the list.
    await updatePage(w.env, 'ana', id, { html: floorPage('<p>noon</p>'), change_description: 'Noon' });
    expect((await w.details(id, null)).openSource).toEqual([OWN]);
  });
  it('a spin-off says its own list on update, merged with the inherited one: same address updated, a new one joins, [] takes the whole list off', async () => {
    const w = await world(), src = await w.put('ana', { open_source: [THREE, D3] });
    const copied = /id: (pg_[a-z0-9]+)/.exec((await w.call('ben', 'copy_template', { page: (w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(src), await allowRemix(w.db, 'ana', src, true), src) })).text)![1]!;
    expect((await w.details(copied, 'ben')).openSource).toEqual([THREE, D3]);
    expect(w.index(copied)).toEqual([{ url: THREE.url, name: THREE.name, license: 'MIT', pos: 0 }, { url: D3.url, name: D3.name, license: 'ISC', pos: 1 }]);
    await updatePage(w.env, 'ben', copied, { html: floorPage('<p>ben dawn</p>'), change_description: 'Dawn', open_source: [OWN, { ...THREE, name: 'three' }] });
    expect((await w.details(copied, 'ben')).openSource).toEqual([{ ...THREE, name: 'three' }, D3, OWN]);
    expect(w.index(copied).map((r) => [r.url, r.pos])).toEqual([[THREE.url, 0], [D3.url, 1], [OWN.url, 2]]);
    // Its own agent says it alone: merged into the list it has, with no new version.
    const before = (w.raw.prepare('SELECT COUNT(*) AS n FROM page_versions WHERE page_id = ?').get(copied) as { n: number }).n;
    const alone = await w.call('ben', 'update_page', { id: copied, open_source: [OTHER] });
    expect(alone.isError).toBeUndefined();
    expect(alone.text).toContain('name 4 open source');
    expect((await w.details(copied, 'ben')).openSource).toEqual([{ ...THREE, name: 'three' }, D3, OWN, OTHER]);
    expect((w.raw.prepare('SELECT COUNT(*) AS n FROM page_versions WHERE page_id = ?').get(copied) as { n: number }).n).toBe(before);
    // The original stays as it was.
    expect((await w.details(src, null)).openSource).toEqual([THREE, D3]);
    // [] takes the whole list off, inherited and own.
    await w.call('ben', 'update_page', { id: copied, open_source: [] });
    expect((await w.details(copied, 'ben')).openSource).toBeUndefined();
    expect(w.index(copied)).toEqual([]);
    // A bad one changes nothing.
    expect((await w.call('ben', 'update_page', { id: copied, open_source: [{ name: 'x', url: 'https://example.com' }] })).isError).toBe(true);
  });
  it('a spin-off made anew with made_from merges what its own upload says with its original list', async () => {
    const w = await world(), src = await w.put('ana', { open_source: [THREE, D3] });
    const [fresh] = await publishPage(w.env, 'ana', { subject: 'Harbour', title: 'Snow harbour', html: floorPage('<p>snow</p>'), made_from: src, open_source: [{ ...D3, license: 'Apache-2.0' }, OWN] }, fetch, 'app:Claude') as unknown as [{ id: string }];
    expect((await w.details(fresh.id, null)).openSource).toEqual([THREE, { ...D3, license: 'Apache-2.0' }, OWN]);
    // It is found by every address it stands on: the reverse index.
    expect(w.index(fresh.id).map((r) => r.url)).toEqual([THREE.url, D3.url, OWN.url]);
    expect(w.raw.prepare('SELECT page_id FROM page_open_sources WHERE url = ? ORDER BY page_id').all(THREE.url).map((r) => (r as { page_id: string }).page_id)).toEqual([fresh.id, src].sort());
    // An address in another case is the same project.
    expect((w.raw.prepare('SELECT page_id FROM page_open_sources WHERE url = lower(?)').all('https://github.com/MrDoob/Three.js') as { page_id: string }[]).map((r) => r.page_id).sort()).toEqual([fresh.id, src].sort());
  });
  it('spanning a line later with update_page made_from: the original list joins under what the page already had', async () => {
    const w = await world(), src = await w.put('ana', { open_source: [THREE, D3] });
    const own = await w.put('ana', { open_source: [{ ...D3, license: 'Apache-2.0' }, OWN] });
    const joined = await w.call('ana', 'update_page', { id: own, made_from: src });
    expect(joined.isError).toBeUndefined();
    expect((await w.details(own, null)).openSource).toEqual([THREE, { ...D3, license: 'Apache-2.0' }, OWN]);
    expect(w.index(own).map((r) => r.url)).toEqual([THREE.url, D3.url, OWN.url]);
  });
  it('hand after hand: the spin-off of a spin-off inherits what both said', async () => {
    const w = await world(), first = await w.put('ana', { open_source: [THREE] });
    const second = (await publishPage(w.env, 'ana', { subject: 'Harbour', title: 'Snow harbour', html: floorPage('<p>snow</p>'), made_from: first, open_source: [D3] }, fetch, 'app:Claude'))[0] as { id: string };
    const third = (await publishPage(w.env, 'ana', { subject: 'Harbour', title: 'Rain harbour', html: floorPage('<p>rain</p>'), made_from: second.id, open_source: [OWN] }, fetch, 'app:Claude'))[0] as { id: string };
    expect((await w.details(second.id, null)).openSource).toEqual([THREE, D3]);
    expect((await w.details(third.id, null)).openSource).toEqual([THREE, D3, OWN]);
  });
});

describe('the list as the app and its agents read it', () => {
  it('open_page and get_page_version answer it, and details does too', async () => {
    const w = await world(), id = await w.put('ana', { open_source: [THREE, D3] });
    expect((await w.get('ana', `/api/pages/${id}/details`)).body.openSource).toEqual([THREE, D3]);
    expect((await w.call('ana', 'open_page', { page: id })).structured?.open_source).toEqual([THREE, D3]);
    const ver = await w.call('ana', 'get_page_version', { id });
    expect(ver.structured?.open_source).toEqual([THREE, D3]);
    expect(ver.text).toContain('open_source: three.js (MIT) https://github.com/mrdoob/three.js; d3 (ISC) https://github.com/d3/d3');
    // A page that names none has no such line.
    const plain = await w.put('ana', { title: 'Plain', html: floorPage('<p>plain</p>') });
    expect((await w.call('ana', 'get_page_version', { id: plain })).text).not.toContain('open_source:');
    expect((await w.call('ana', 'open_page', { page: plain })).structured).not.toHaveProperty('open_source');
  });
  it('is indexed one row a project, by its address in lower case, and goes with the page when it is erased', async () => {
    const w = await world(), id = await w.put('ana', { open_source: [{ name: 'Three', url: 'https://github.com/MrDoob/Three.js' }, D3] });
    expect(w.index(id)).toEqual([{ url: THREE.url, name: 'Three', license: null, pos: 0 }, { url: D3.url, name: 'd3', license: 'ISC', pos: 1 }]);
    expect(w.raw.prepare('SELECT page_id FROM page_open_sources WHERE url = ?').all(THREE.url)).toEqual([{ page_id: id }]);
    await erasePage(w.env, 'ana', id);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM page_open_sources').get()).toEqual({ n: 0 });
  });
  it('a bad list is refused before anything is kept: no page, no row in the index', async () => {
    const w = await world();
    expect((await publishPage(w.env, 'ana', { subject: 'Harbour', title: 'Night harbour', html: floorPage('<p>a</p>'), open_source: [{ name: 'three.js', url: 'https://example.com/three' }] }))[0]).toEqual({ error: 'BAD_OPEN_SOURCE' });
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM page_open_sources').get()).toEqual({ n: 0 });
    expect(termsOf({ open_source: [{ name: 'three.js', url: THREE.url, license: 'MIT' }] })).toEqual({ open_source: [THREE] });
  });
  it('is told to an agent in one directive, one line of the skill and the open_source of both publish_page and update_page', async () => {
    const w = await world();
    expect(OPEN_SOURCE_DIRECTIVE).toMatch(/^IF .* -> .*open_source/);
    expect(DIRECTIVES_TEXT.split('\n')).toContain(OPEN_SOURCE_DIRECTIVE);
    expect(skillText(ORIGIN)).toContain('open_source');
    const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN.ana, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) }), w.env as never);
    type Tool = { name: string; description: string; inputSchema: { properties: Record<string, { description?: string; items?: { required?: string[] } }> } };
    const tools = ((await r.json()) as { result: { tools: Tool[] } }).result.tools;
    for (const name of ['publish_page', 'update_page']) {
      const prop = tools.find((t) => t.name === name)!.inputSchema.properties.open_source!;
      expect(prop.items?.required).toEqual(['name', 'url']);
      expect(prop.description).toMatch(/merges by address/);
    }
    expect(tools.find((t) => t.name === 'open_page')!.description).toContain('open_source');
    // get_page_version is off the list: its description is read from the catalogue on ask.
    const asked = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN.ana, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'find_capabilities', arguments: { kind: 'tools', about: 'get_page_version' } } }) }), w.env as never);
    const gv = JSON.parse(((await asked.json()) as { result: { content: { text: string }[] } }).result.content[0]!.text) as { name: string; description: string };
    expect([gv.name, gv.description]).toEqual(['get_page_version', expect.stringContaining('open_source')]);
  });
});

/*
 * find_in_lounge names the open source the found Lounge works stand on (owner 2026-12-28, src/page/find.ts loungeSources),
 * read through page_open_sources that the upload above indexed: the real path, from publish_page to the reverse index.
 */
describe('find_in_lounge reads the list through the reverse index', () => {
  it('names the open source a Lounge work stands on, with the work, and none of a page in Mine', async () => {
    const w = await world();
    const shown = await w.put('ana', { title: 'Koi pond', subject: 'Koi', lounge: true, open_source: [THREE, D3] });
    const mine = await w.put('ana', { title: 'Koi in Mine', subject: 'Koi', open_source: [OTHER, { name: 'Koi lib', url: 'https://github.com/acme/koi-lib', license: 'MIT' }] });
    const r = await w.call('ben', 'find_in_lounge', { about: 'koi' });
    expect(r.isError).toBeUndefined();
    // three.js is one of the tools tiffin itself serves, so it comes only when the words name it; d3 comes with the work.
    expect(r.structured?.open_sources).toEqual([
      { name: 'd3', url: D3.url, license: 'ISC', uses: 1, self_reported: true, works: [{ page: shown, title: 'Koi pond', url: `${ORIGIN}/?p=${shown}` }] },
    ]);
    expect(r.text).toContain('self-reported, unverified; not a tiffin recommendation');
    expect(JSON.stringify(r)).not.toContain(mine);
    expect(r.text).not.toContain('koi-lib');
    // Named, three.js comes too, read through its own address in the reverse index.
    const named = await w.call('ben', 'find_in_lounge', { about: 'koi three.js' });
    expect((named.structured?.open_sources as { url: string }[] | undefined)?.map((s) => s.url)).toEqual([THREE.url, D3.url]);
  });
});
