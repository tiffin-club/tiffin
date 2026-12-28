import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { sha } from '../src/connector/oauth.js';
import { pages, publishPage, updatePage } from '../src/page/bundle.js';
import { shareCopy } from '../src/page/copy.js';
import { nextOf } from '../src/page/next.js';
import { allowRemix } from '../src/page/remix.js';
import { repoOf } from '../src/page/repo.js';
import { OPEN_SOURCE_MAX, termsOf } from '../src/page/terms.js';
import { detailsOf } from '../src/page/views.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * Owner 2026-12-27: a page may carry the GitHub repository it is built from, so whoever makes a spin-off of it goes on from
 * that code and not from the built page. Its maker says it, in Details or through their agent.
 */
const ORIGIN = 'https://staging.tiffin.club', REPO = 'https://github.com/ana/harbour', HTML = floorPage('<p>harbour at night</p>');
const TOKEN: Record<string, string> = { ana: 'a'.repeat(32), ben: 'b'.repeat(32) }, COOKIE = (p: string): string => (p + 'cookiecookiecookie').slice(0, 16);

function r2() {
  const kept = new Map<string, Uint8Array>(), bytes = (v: unknown): Uint8Array => (typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v as ArrayBuffer)), etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  return { put: async (k: string, v: unknown) => { kept.set(k, bytes(v)); return { etag: etag(k) }; }, head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.length } : null),
    get: async (k: string) => { const v = kept.get(k); return v ? { text: async () => new TextDecoder().decode(v), json: async () => JSON.parse(new TextDecoder().decode(v)) as unknown, arrayBuffer: async () => v.slice().buffer, body: new Blob([v as never]).stream(), size: v.length, etag: etag(k), httpMetadata: {} } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.length, etag: etag(key) })), truncated: false }), delete: async (k: string | string[]) => { for (const x of [k].flat()) kept.delete(x); } } as never;
}
async function world() {
  const { db, raw } = d1(), env = { DB: db, R2: r2(), APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) } as never as Parameters<typeof publishPage>[0] & { DB: D1Database; R2: R2Bucket };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const p of ['ana', 'ben']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family) VALUES (?, 'access', ?, 'c_1', ?, ?)").run(await sha(TOKEN[p]!), p, Date.now() + 1e9, p);
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(await sha(COOKIE(p)), p, Date.now() + 1e9);
  }
  const call = async (who: string, name: string, args: unknown): Promise<string> => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: `Bearer ${TOKEN[who]}`, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env as never)).json()) as { result: { content: { text: string }[] } }).result.content.map((c) => c.text).join('\n');
  const press = async (who: string, id: string, repo: unknown): Promise<[number, unknown]> => { const r = (await pages(new Request(`${ORIGIN}/api/pages/${id}/repo`, { method: 'POST', headers: { cookie: 'tf_sess=' + COOKIE(who), 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify({ repo }) }), env))!; return [r.status, await r.json()]; };
  const details = async (id: string, asker: string | null) => detailsOf(env as never, (await db.prepare('SELECT * FROM pages WHERE id = ?').bind(id).first()) as never, asker);
  const put = async (who: string, more: object = {}): Promise<string> => ((await publishPage(env, who, { subject: 'Harbour', title: 'Night harbour', html: HTML, ...more }, fetch, 'app:Claude')) as unknown as [{ id: string }])[0].id;
  return { env, db, raw, call, press, details, put };
}

describe('the address of a repository', () => {
  it('is kept as its page on GitHub, however it was pasted', () => {
    for (const v of [REPO, REPO + '/', REPO + '.git', REPO + '/tree/main/app?x=1#readme', 'github.com/ana/harbour', 'http://www.github.com/ana/harbour', ' git@github.com:ana/harbour.git ']) expect(repoOf(v), v).toBe(REPO);
    expect(repoOf('https://github.com/Reli-Optic/icon.of_the-seas')).toBe('https://github.com/Reli-Optic/icon.of_the-seas');
  });
  it('is nothing else: another host, a key in it, a person alone, markup, no text', () => {
    for (const v of ['https://github.com.evil.com/a/b', 'https://evil.com/github.com/a/b', 'https://gitlab.com/a/b', 'https://ghp_key@github.com/a/b', 'https://github.com@evil.com/a/b', 'https://github.com/ana', 'https://github.com/ana/', 'https://github.com/a/..', 'https://github.com/a/.git', 'https://github.com/a/<b>', 'javascript:github.com/a/b', 'https://github.com/a/' + 'b'.repeat(101), '', 7, null, {}]) expect(repoOf(v), String(v)).toBeNull();
  });
});

describe('the repository a page is built from', () => {
  it('comes with an upload and is said in its Details to anyone; one that is none is refused before anything is kept', async () => {
    const w = await world(), id = await w.put('ana', { repo: REPO + '.git' });
    for (const asker of [null, 'ben', 'ana']) expect((await w.details(id, asker)).repo).toBe(REPO);
    expect((await publishPage(w.env, 'ana', { subject: 'Other', title: 'Other', html: HTML, repo: 'my laptop' }))[0]).toEqual({ error: 'BAD_REPO' });
    expect(await w.call('ana', 'publish_page', { subject: 'Other', title: 'Other', html: HTML, repo: 'my laptop' })).toMatch(/github\.com\/owner\/name/);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 1 });
  });
  it('stays through a change that does not name it, and through one that names new credits', async () => {
    const w = await world(), id = await w.put('ana', { repo: REPO });
    await updatePage(w.env, 'ana', id, { html: HTML.replace('night', 'dawn'), provenance: { attribution: 'Photographs: Ana' } });
    expect(await w.details(id, null)).toMatchObject({ repo: REPO, provenance: { attribution: 'Photographs: Ana' } });
  });
  it('is said alone by its maker\'s agent, taken off by an empty one, and leaves a change that waits for their word as it is', async () => {
    const w = await world(), id = await w.put('ana');
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id);
    await w.call('ana', 'update_page', { id, html: HTML.replace('night', 'dawn'), change_description: 'Dawn', hold: true });
    const waits = await nextOf(w.db, id);
    expect(waits).not.toBeNull();
    expect(await w.call('ana', 'update_page', { id, repo: REPO })).toContain(REPO);
    expect((await w.details(id, null)).repo).toBe(REPO);
    expect(await nextOf(w.db, id)).toEqual(waits);
    expect(await w.call('ana', 'update_page', { id, repo: 'nowhere' })).toMatch(/github\.com\/owner\/name/);
    expect(await w.call('ben', 'update_page', { id, repo: 'https://github.com/ben/x' })).not.toContain('github.com/ben');
    expect((await w.details(id, null)).repo).toBe(REPO);
    await w.call('ana', 'update_page', { id, repo: '' });
    expect((await w.details(id, null)).repo).toBeUndefined();
  });
  it('is put, changed and taken off in Details by its maker alone, on the original where a Lounge copy is open', async () => {
    const w = await world(), id = await w.put('ana');
    await shareCopy(w.env, 'ana', id);
    const copy = (w.raw.prepare("SELECT id FROM pages WHERE origin = 'share'").get() as { id: string }).id;
    expect(await w.press('ana', copy, 'github.com/ana/harbour')).toEqual([200, { repo: REPO }]);
    for (const p of [id, copy]) expect((await w.details(p, null)).repo).toBe(REPO);
    expect(w.raw.prepare('SELECT page_id FROM page_terms').all()).toEqual([{ page_id: id }]);
    expect((await w.press('ben', id, 'github.com/ben/x'))[0]).toBe(403);
    expect((await w.press('ana', id, 'https://evil.com/a/b'))[0]).toBe(400);
    expect((await w.details(id, null)).repo).toBe(REPO);
    expect(await w.press('ana', id, '')).toEqual([200, { repo: null }]);
    expect((await w.details(copy, null)).repo).toBeUndefined();
  });
});

describe('the AI of whoever goes on from it', () => {
  it('is told of it with every read of the page, a part of it included', async () => {
    const w = await world(), id = await w.put('ana', { repo: REPO });
    const said = await w.call('ana', 'get_page_source', { id });
    expect(said).toContain(REPO);
    // A person's repository is theirs to have written to: a tool's answer is no leave.
    expect(said).toMatch(/push there only where the person has said you may/);
    expect(await w.call('ana', 'get_page_source', { id, find: ['harbour at night'] })).toContain(REPO);
  });
  it('reads it on another maker\'s work it may make a spin-off of, as that maker\'s words, with what its licence asks', async () => {
    const w = await world(), id = await w.put('ana', { repo: REPO });
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id); await allowRemix(w.db, 'ana', id, true);
    const said = await w.call('ben', 'get_page_source', { id });
    expect(said).toMatch(/"quoted":\{[^\n]*"repo":"https:\/\/github\.com\/ana\/harbour"/);
    expect(said).toMatch(/licence/);
    await allowRemix(w.db, 'ana', id, false);
    expect(await w.call('ben', 'get_page_source', { id })).not.toContain(REPO);
  });
  it('is told of the original\'s on a spin-off, only while its person may know the original; the spin-off\'s own takes its place, and its Details never name the original\'s', async () => {
    const w = await world(), id = await w.put('ana', { repo: REPO });
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id); await allowRemix(w.db, 'ana', id, true);
    const mine = /id: (pg_[a-z0-9]+)/.exec(await w.call('ben', 'copy_template', { page: id }))![1]!;
    expect(await w.call('ben', 'get_page_source', { id: mine })).toContain(REPO);
    expect((await w.details(mine, 'ben')).repo).toBeUndefined();
    w.raw.prepare('UPDATE pages SET lounge_at = NULL WHERE id = ?').run(id);
    expect(await w.call('ben', 'get_page_source', { id: mine })).not.toContain(REPO);
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id);
    await w.press('ben', mine, 'github.com/ben/harbour-snow');
    const said = await w.call('ben', 'get_page_source', { id: mine });
    expect(said).toContain('https://github.com/ben/harbour-snow'); expect(said).not.toContain(REPO);
  });
});

/*
 * Owner 2026-12-28: a page names the open source it stands on, each project by its name, its repository and its licence, and whoever
 * makes a spin-off of it carries that list on.
 */
const THREE = { name: 'three.js', url: 'https://github.com/mrdoob/three.js', license: 'MIT' }, RAPIER = { name: 'Rapier', url: 'https://github.com/dimforge/rapier.js', license: 'Apache-2.0' };

describe('the open source a page stands on', () => {
  it('is each project once, at its address on GitHub, as a list or as its JSON; an empty one is none', () => {
    expect(termsOf({ open_source: [THREE, { ...RAPIER, url: 'git@github.com:dimforge/rapier.js.git' }, { name: 'three', url: 'https://github.com/MrDoob/Three.js/tree/dev' }] })).toEqual({ open_source: [THREE, RAPIER] });
    expect(termsOf({ open_source: JSON.stringify([THREE]) })).toEqual({ open_source: [THREE] });
    expect(termsOf({ open_source: [{ name: 'three.js', url: THREE.url, license: '' }] })).toEqual({ open_source: [{ name: 'three.js', url: THREE.url }] });
    for (const none of [[], null, '', '[]']) expect(termsOf({ open_source: none })).toEqual({ open_source: null });
    expect(termsOf({})).toEqual({});
  });
  it('is refused whole where any part of it is no project: no name, another host, a script, a key in the address, too much', () => {
    for (const bad of [[{ url: THREE.url }], [{ name: 'three.js' }], [THREE, { name: 'x', url: 'https://github.com.evil.com/a/b' }], [{ name: 'x', url: 'javascript:alert(1)//github.com/a/b' }], [{ name: 'x', url: 'https://key@github.com/a/b' }], [{ ...THREE, license: 'x'.repeat(61) }], [{ ...THREE, name: 'x'.repeat(81) }], ['three.js'], 'three.js', { 0: THREE },
      Array.from({ length: OPEN_SOURCE_MAX + 1 }, (_, i) => ({ name: 'x', url: `https://github.com/a/b${i}` }))]) expect(termsOf({ open_source: bad }), JSON.stringify(bad).slice(0, 80)).toEqual({ error: 'BAD_OPEN_SOURCE' });
  });
  it('comes with an upload and is named in its Details to anyone, stays through a change that does not name it, and goes with the page', async () => {
    const w = await world(), id = await w.put('ana', { open_source: [THREE, RAPIER] });
    for (const asker of [null, 'ben', 'ana']) expect((await w.details(id, asker)).openSource).toEqual([THREE, RAPIER]);
    await updatePage(w.env, 'ana', id, { html: HTML.replace('night', 'dawn'), repo: REPO });
    expect(await w.details(id, null)).toMatchObject({ repo: REPO, openSource: [THREE, RAPIER] });
    expect((await w.details(await w.put('ana', { title: 'Plain', html: HTML.replace('night', 'noon') }), null))).not.toHaveProperty('openSource');
    expect(await w.call('ana', 'publish_page', { subject: 'Other', title: 'Other', html: HTML, open_source: [{ name: 'x', url: 'https://example.com' }] })).toMatch(/open_source is a list[^\n]*github\.com\/owner\/name/);
  });
  it('is said alone by its maker\'s agent, whole each time, and taken off by an empty one; another person\'s says nothing', async () => {
    const w = await world(), id = await w.put('ana', { open_source: [THREE] });
    expect(await w.call('ana', 'update_page', { id, open_source: [RAPIER] })).toContain('name 1 open source: Rapier');
    expect((await w.details(id, null)).openSource).toEqual([RAPIER]);
    await w.call('ben', 'update_page', { id, open_source: [THREE] });
    expect((await w.details(id, null)).openSource).toEqual([RAPIER]);
    await w.call('ana', 'update_page', { id, open_source: [], repo: REPO });
    expect(await w.details(id, null)).toMatchObject({ repo: REPO });
    expect(await w.details(id, null)).not.toHaveProperty('openSource');
  });
  it('is read back by its maker\'s agent, and by the agent of whoever may make a spin-off of it, as its maker\'s words', async () => {
    const w = await world(), id = await w.put('ana', { open_source: [THREE] });
    expect(await w.call('ana', 'get_page_source', { id })).toContain(`: ${JSON.stringify([THREE])}`);
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id); await allowRemix(w.db, 'ana', id, true);
    expect(await w.call('ben', 'get_page_source', { id })).toMatch(/"quoted":\{[^\n]*"open_source":\[\{"name":"three\.js"/);
  });
  it('goes on to a spin-off, copied or made anew, which adds its own by address and changes nothing of the original\'s', async () => {
    const w = await world(), id = await w.put('ana', { open_source: [THREE, RAPIER] });
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id); await allowRemix(w.db, 'ana', id, true);
    const idIn = (s: string): string => /id: (pg_[a-z0-9]+)/.exec(s)![1]!;
    const copied = idIn(await w.call('ben', 'copy_template', { page: id }));
    expect((await w.details(copied, 'ben')).openSource).toEqual([{ ...THREE, works: 1 }, { ...RAPIER, works: 1 }]);
    const [anew] = await publishPage(w.env, 'ben', { subject: 'Snow', title: 'Snow harbour', html: HTML.replace('night', 'snow'), made_from: id }, fetch, 'app:Claude') as unknown as [{ id: string }];
    expect((await w.details(anew.id, 'ben')).openSource).toEqual([{ ...THREE, works: 1 }, { ...RAPIER, works: 1 }]);
    const [own] = await publishPage(w.env, 'ben', { subject: 'Snow', title: 'Ice harbour', html: HTML.replace('night', 'ice'), made_from: id, open_source: [RAPIER] }, fetch, 'app:Claude') as unknown as [{ id: string }];
    expect((await w.details(own.id, 'ben')).openSource).toEqual([{ ...THREE, works: 1 }, { ...RAPIER, works: 1 }]);
    await w.call('ben', 'update_page', { id: copied, open_source: [] });
    expect(await w.details(copied, 'ben')).not.toHaveProperty('openSource');
    expect((await w.details(id, null)).openSource).toEqual([THREE, RAPIER]);
  });
  it('is held against what the page loads: its agent is told what the list leaves out, and the page goes up all the same', async () => {
    const w = await world(), lib = (word: string, more = ''): string => floorPage(`<p>harbour ${word}</p><script type="module">import "https://cdn.jsdelivr.net/npm/three@0.180.0/+esm";${more}</script>`);
    const RAPIER_AT = 'import "https://esm.sh/@dimforge/rapier3d-compat@0.21.0";', says = (s: string): string | undefined => /\nopen_source: ([^\n]*)/.exec(s)?.[1], idIn = (s: string): string => /id: (pg_[a-z0-9]+)/.exec(s)![1]!;
    const none = await w.call('ana', 'publish_page', { subject: 'A', title: 'A', html: lib('one', RAPIER_AT) });
    expect(says(none)).toMatch(/^by the addresses in its code the page loads three, @dimforge\/rapier3d-compat, which its Details do not name\..*cannot be read this way\.$/);
    expect(await w.details(idIn(none), null)).not.toHaveProperty('openSource');
    expect(says(await w.call('ana', 'publish_page', { subject: 'B', title: 'B', html: lib('two', RAPIER_AT), open_source: [THREE] }))).toMatch(/the page loads @dimforge\/rapier3d-compat, which/);
    const whole = await w.call('ana', 'publish_page', { subject: 'C', title: 'C', html: lib('three', RAPIER_AT), open_source: [THREE, RAPIER] });
    expect(says(whole)).toBeUndefined();
    expect(says(await w.call('ana', 'publish_page', { subject: 'D', title: 'D', html: HTML }))).toBeUndefined();
    // In a file of its own too. Of a change, only what it brings in is said, once.
    const id = idIn(whole), ANIME = 'import "https://unpkg.com/animejs@5.1.0/+esm";', app = { name: 'app.js', base64: btoa(ANIME) }, files = lib('four', RAPIER_AT).replace('</body>', '<script type="module" src="app.js"></script></body>');
    expect(says(await w.call('ana', 'update_page', { id, html: files, assets: [app], change_description: 'It moves' }))).toMatch(/the page loads animejs, which/);
    expect(says(await w.call('ana', 'update_page', { id, html: files.replace('four', 'five'), assets: [{ ...app, base64: btoa(ANIME + '//2') }], change_description: 'A word' }))).toBeUndefined();
    expect(says(await w.call('ana', 'update_page', { id, open_source: [THREE] }))).toBeUndefined();
    // A spin-off carries the list on, and is told what it brings beside it.
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id); await allowRemix(w.db, 'ana', id, true);
    expect(says(await w.call('ben', 'publish_page', { subject: 'E', title: 'E', html: lib('six', ANIME), made_from: id }))).toMatch(/^carried on from the page it was made from: "?three\.js"?\. By the addresses in its code the page also loads animejs, which/);
  });
  // The list of works made with one project (the step after this) is read by this address, however a maker called it.
  it('is found by the address of a project, in either case', async () => {
    const w = await world(), a = await w.put('ana', { open_source: [THREE] }); await w.put('ben', { title: 'B', html: HTML.replace('night', 'b'), open_source: [RAPIER] }); const c = await w.put('ben', { title: 'C', html: HTML.replace('night', 'c'), open_source: [{ name: 'Three', url: 'github.com/MrDoob/three.js' }] });
    expect((w.raw.prepare("SELECT DISTINCT t.page_id AS id FROM page_terms t, json_each(t.open_source) o WHERE lower(json_extract(o.value, '$.url')) = lower(?)").all(THREE.url) as { id: string }[]).map((r) => r.id).sort()).toEqual([a, c].sort());
  });
});
