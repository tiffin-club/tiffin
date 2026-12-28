import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { canSee } from '../src/page/link.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';
import { pressKeep } from './press-keep.js';

/*
 * Every page link the connector gives plays for whoever has it, signed in or not (owner 12-21: a link an agent handed
 * on opened only to a lock and Sign in). Since a private page's files follow its key (#811/#812), a link without the
 * key plays for its owner alone; so wherever the connector gives a page's address it gives the live keyed link. A list
 * gives none (owner 12-22): the link is asked for one page at a time.
 */
const ORIGIN = 'https://staging.tiffin.club', T = 'a'.repeat(32);
const VAULT_SECRET = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const sha = (t: string): string => createHash('sha256').update(t).digest('hex');

function bucket(): R2Bucket {
  const kept = new Map<string, Uint8Array>();
  const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
  return {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => new TextDecoder().decode(o), json: async () => JSON.parse(new TextDecoder().decode(o)), body: new Blob([o]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
}

async function world() {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'p1@x', 'p1', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(sha(T), Date.now() + 3_600_000);
  const env = { DB: db, R2: bucket(), APP_ORIGIN: ORIGIN, VAULT_SECRET };
  let n = 0;
  const said = async (name: string, args: unknown): Promise<string> => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: stated(name, args) } }) }), env as never)).json()) as { result: { content: { text: string }[] } }).result.content[0]!.text;
  // Whether a link plays for someone signed out: the page it names, opened with the key it carries.
  const playsSignedOut = async (link: string): Promise<boolean> => {
    const u = new URL(link), id = u.searchParams.get('p')!;
    const row = raw.prepare('SELECT id, made_by, lounge_at, link_gen FROM pages WHERE id = ?').get(id) as { id: string; made_by: string; lounge_at: number | null; link_gen: number };
    return canSee(env, row, null, u.searchParams.get('k'));
  };
  return { env, said, raw, playsSignedOut };
}
const links = (t: string): string[] => t.match(/https:\/\/\S+\?p=pg_\S+/g) ?? [];

describe('the links the connector gives', () => {
  it('play signed out: on publish, on update and revert, when asked for, after New link', async () => {
    const w = await world();
    const made = await w.said('publish_page', { subject: 'Deep Time', title: 'Strata', html: floorPage('<p>Strata</p>') });
    const id = made.match(/id: (pg_[a-z0-9]+)/)![1]!;
    expect(links(made).length).toBeGreaterThan(0);
    for (const l of links(made)) expect(await w.playsSignedOut(l)).toBe(true);

    // A list names its pages and carries no key; a page's link is asked for one page at a time, by either tool.
    const listed = await w.said('tiffin_pages', { tiffin: 'Deep Time' });
    expect(listed).toContain(id);
    expect(listed).not.toMatch(/&k=|https:/);
    expect(await w.said('my_tiffins', {})).not.toContain('&k=');
    for (const [tool, args] of [['get_page_source', { id, file: 'link' }], ['tiffin_pages', { tiffin: `${id} link` }]] as const) {
      const asked = links(await w.said(tool, args));
      expect(asked).toHaveLength(1);
      expect(await w.playsSignedOut(asked[0]!)).toBe(true);
    }

    // New link in tiffin: the old key is shut, and what the connector gives next is the new one.
    w.raw.prepare('UPDATE pages SET link_gen = 2 WHERE id = ?').run(id);
    const changed = await w.said('update_page', { id, html: floorPage('<p>Strata, again</p>'), change_description: 'Says again' }); await pressKeep(w.env, id);
    expect(links(changed).length, changed).toBeGreaterThan(0);
    for (const l of links(changed)) expect(await w.playsSignedOut(l)).toBe(true);
    const fed = await w.said('set_page_data', { id, data: { era: 'Cambrian' } });
    expect(links(fed).length, fed).toBeGreaterThan(0);
    for (const l of links(fed)) expect(await w.playsSignedOut(l)).toBe(true);
    const back = await w.said('revert_page', { id, version: 1 });
    expect(links(back).length).toBeGreaterThan(0);
    for (const l of links(back)) expect(await w.playsSignedOut(l)).toBe(true);
    for (const l of links(await w.said('get_page_source', { id, file: 'link' }))) expect(await w.playsSignedOut(l)).toBe(true);
  });

  it('give none for a private upload: it plays for its owner alone, updated or not, and takes no Lounge or take', async () => {
    const w = await world();
    const made = await w.said('publish_page', { subject: 'Deep Time', title: 'Strata', html: floorPage('<p>Strata</p>'), private: true });
    const id = made.match(/id: (pg_[a-z0-9]+)/)![1]!;
    expect(made).toContain('with no link');
    expect(made).not.toContain('&k=');
    expect(w.raw.prepare('SELECT link_gen, lounge_at FROM pages WHERE id = ?').get(id)).toMatchObject({ link_gen: -1, lounge_at: null });
    expect(await w.playsSignedOut(`${ORIGIN}/?p=${id}`)).toBe(false);
    const changed = await w.said('update_page', { id, html: floorPage('<p>Strata, again</p>'), change_description: 'Says again' });
    expect(changed).not.toContain('&k=');
    // Sent again, private or not: the same page, still with no link.
    const again = await w.said('publish_page', { subject: 'Deep Time', title: 'Strata', html: floorPage('<p>Strata, again</p>') });
    expect(again).not.toContain('&k=');
    expect(await w.said('publish_page', { subject: 'Deep Time', title: 'Two', html: floorPage('<p>Two</p>'), private: true, lounge: true })).toContain('cannot go to the Lounge');
    expect(await w.said('publish_page', { take_of: id, title: 'Take', html: floorPage('<p>Take</p>'), private: true })).toContain('cannot be private');
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toMatchObject({ n: 1 });
  });

  it('keep a page private when an app with an older tool list sends private as text', async () => {
    const w = await world();
    for (const [i, value] of ['true', 'True', 1].entries()) {
      const made = await w.said('publish_page', { subject: 'Deep Time', title: `Text ${i}`, html: floorPage(`<p>Text ${i}</p>`), private: value });
      expect(made).not.toContain('&k=');
    }
    expect(w.raw.prepare('SELECT DISTINCT link_gen FROM pages').all()).toEqual([{ link_gen: -1 }]);
    expect(links(await w.said('publish_page', { subject: 'Deep Time', title: 'Open', html: floorPage('<p>Open</p>'), private: 'false' }))).toHaveLength(1);
  });

  it('say so when the person stopped the link, and give no key', async () => {
    const w = await world();
    const id = (await w.said('publish_page', { subject: 'Deep Time', title: 'Strata', html: floorPage('<p>Strata</p>') })).match(/id: (pg_[a-z0-9]+)/)![1]!;
    w.raw.prepare('UPDATE pages SET link_gen = -1 WHERE id = ?').run(id);
    const listed = await w.said('tiffin_pages', { tiffin: 'Deep Time' });
    expect(listed).not.toContain('&k=');
    expect(listed).toContain('its link is stopped');
    const asked = await w.said('get_page_source', { id, file: 'link' });
    expect(asked).toContain('has no link');
    expect(asked).not.toContain('&k=');
  });
});
