import { MORE } from '../src/worker.js';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { PIECE } from '../src/page/source.js';
import { d1 } from './d1.js';
import { floorPage, SAID, stated } from './floor.js';
import { pressKeep } from './press-keep.js';

/*
 * Owner 2026-12-22: an app that keeps the tool list it read as it connected (ChatGPT, until its person presses Refresh)
 * reads a page back and puts another take beside it with the tools it already has, its person pressing nothing. OLD is
 * the list as it stood before take_of and get_page_source (740499e, 2026-12-17), the parts used here: an app can send no
 * other tool and no other argument, so `call` refuses them as the app would.
 */
const OLD: Record<string, { args: string[]; required: string[] }> = {
  my_tiffins: { args: [], required: [] },
  tiffin_pages: { args: ['tiffin'], required: ['tiffin'] },
  set_page_data: { args: ['id', 'data'], required: ['id', 'data'] },
  publish_page: { args: ['tiffin', 'subject', 'title', 'subtitle', 'html', 'assets', 'data', 'cover', 'color', 'meta'], required: ['title', 'html'] },
};
const ORIGIN = 'https://staging.tiffin.club', GPT = 'g'.repeat(32), EDITS = 'e'.repeat(32), OTHER = 'o'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

const idOf = (r: { head: string }): string => r.head.match(/id: (pg_[a-z0-9]+)/)![1]!;

async function world() {
  const { db, raw } = d1(), kept = new Map<string, Uint8Array>();
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : new TextEncoder().encode(String(v))); return { etag: k }; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.length, etag: k, httpMetadata: {}, body: new Blob([o.slice()]).stream(), text: async () => new TextDecoder().decode(o), json: async () => JSON.parse(new TextDecoder().decode(o)), arrayBuffer: async () => o.slice().buffer } : null; },
    head: async (k: string) => (kept.has(k) ? {} : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.length, etag: key })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  };
  for (const p of ['pA', 'pB']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_gpt', 'ChatGPT', '[]', 0)").run();
  for (const [t, p, scope] of [[GPT, 'pA', 'pages:create'], [EDITS, 'pA', 'pages:create pages:edit'], [OTHER, 'pB', null]] as const) raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, scope) VALUES (?, 'access', ?, 'c_gpt', ?, ?)").run(await sha(t), p, Date.now() + 3_600_000, scope);
  const env = { MORE, DB: db, R2: r2, APP_ORIGIN: ORIGIN, VAULT_SECRET: Buffer.alloc(32, 7).toString('base64') };
  const call = async (name: string, args: Record<string, unknown>, token = GPT) => {
    const has = OLD[name];
    if (!has || Object.keys(args).some((k) => !has.args.includes(k)) || has.required.some((k) => !(k in args))) throw new Error(`an old list cannot send ${name}(${Object.keys(args)})`);
    const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: stated(name, args) } }) }), env as never);
    const out = ((await r.json()) as { result: { content: { text: string }[]; isError?: boolean } }).result;
    return { head: out.content[0]!.text, body: out.content[1]?.text ?? '', bad: Boolean(out.isError) };
  };
  const made = async (html: string, more: Record<string, unknown> = {}): Promise<string> => (await call('publish_page', { subject: 'Tides', title: 'Low tide', html, ...more })).head.match(/id: (pg_[a-z0-9]+)/)![1]!;
  const row = (id: string) => raw.prepare('SELECT track_id, take_of FROM pages WHERE id = ?').get(id) as { track_id: string; take_of: string | null };
  const list = async () => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + GPT, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) }), env as never)).json()) as { result: { tools: { name: string; inputSchema: { properties: Record<string, unknown> } }[] } }).result.tools;
  const file = (id: string, path: string): string | null => { const o = kept.get(`pages/${id}/assets/${path}`); return o ? new TextDecoder().decode(o) : null; };
  /** The whole catalogue, on demand (find_capabilities kind tools, about all): a tool added and off the list is still accounted for. */
  const everything = async (): Promise<{ name: string; description: string; inputSchema: { properties: Record<string, unknown> } }[]> => {
    const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + GPT, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'find_capabilities', arguments: { kind: 'tools', about: 'all' } } }) }), env as never);
    return (JSON.parse(((await r.json()) as { result: { content: { text: string }[] } }).result.content[0]!.text) as { tools: { name: string; description: string; inputSchema: { properties: Record<string, unknown> } }[] }).tools;
  };
  return { env, raw, call, made, row, list, file, everything };
}

describe('an app holding the tool list of before 2026-12-17', () => {
  it('is told, where it looks for the page, that a page\'s id goes where a tiffin\'s does', async () => {
    const w = await world();
    await w.made(floorPage('<p>one</p>'));
    for (const said of [await w.call('my_tiffins', {}), await w.call('tiffin_pages', { tiffin: 'Tides' })]) {
      expect(said.head).toMatch(/tiffin_pages with a page's id, pg_\.\.\., as tiffin reads that page/);
      expect(said.head).toMatch(/publish_page with a page's id as tiffin/);
    }
  });

  it('reads a page whole, then puts another take beside it, private, in the same tiffin', async () => {
    const w = await world(), html = floorPage('<p>the first</p>');
    const id = await w.made(html);
    const read = await w.call('tiffin_pages', { tiffin: id });
    expect(read.bad).toBe(false);
    expect(read.body).toBe(html);
    const take = (await w.call('publish_page', { tiffin: id, title: 'Low tide, again', html: read.body.replace('the first', 'the second') })).head.match(/id: (pg_[a-z0-9]+)/)![1]!;
    expect(w.row(take)).toEqual({ track_id: w.row(id).track_id, take_of: id });
  });

  it('brings the files of the page along to a take that uses them, but for those sent anew; and none to one that does not', async () => {
    const w = await world(), b64 = (t: string): string => Buffer.from(t).toString('base64');
    const id = await w.made(floorPage('<script src="app.js"></script>'), { assets: [{ name: 'app.js', base64: b64('new Audio("sound/" + 1 + ".json")') }, { name: 'sound/1.json', base64: b64('{"note":1}') }] });
    const { body } = await w.call('tiffin_pages', { tiffin: id });
    const take = idOf(await w.call('publish_page', { tiffin: id, title: 'Again', html: body.replace('<body>', '<body><!-- again -->'), assets: [{ name: 'sound/1.json', base64: b64('{"note":2}') }] }));
    expect(w.file(take, 'app.js')).toContain('new Audio');
    expect(w.file(take, 'sound/1.json')).toBe('{"note":2}');
    const other = idOf(await w.call('publish_page', { tiffin: id, title: 'Another', html: floorPage('<p>on its own</p>') }));
    expect(w.file(other, 'app.js')).toBeNull();
    // A journal is read only by an app let into it, so no take carries its files out.
    w.raw.prepare("UPDATE pages SET origin = 'journal' WHERE id = ?").run(id);
    expect(w.file(idOf(await w.call('publish_page', { tiffin: id, title: 'Out of it', html: body })), 'app.js')).toBeNull();
  });

  it('is told in words what is wrong with a page\'s id, in the one argument it has', async () => {
    const w = await world(), id = await w.made(floorPage('<p>one</p>'));
    expect((await w.call('publish_page', { tiffin: 'pg_nothere', title: 'x', html: floorPage('<p>x</p>') })).head).toMatch(/no such page of this person/i);
    expect((await w.call('tiffin_pages', { tiffin: `${id} none.js` })).head).toContain(`tiffin "${id}"`);
    expect((await w.call('tiffin_pages', { tiffin: `${id} 999999` })).head).toContain(`tiffin "${id}"`);
  });

  it('reads a long page piece by piece, its text files and its data, told each time what to send next', async () => {
    const w = await world(), html = floorPage(`<p>${'tide '.repeat(PIECE / 4)}</p>`);
    const id = await w.made(html, { assets: [{ name: 'app.js', base64: Buffer.from('let a = 1').toString('base64') }], data: { tide: 1 } });
    let whole = '';
    for (let next: string | undefined = id; next;) {
      const r = await w.call('tiffin_pages', { tiffin: next });
      expect(r.bad).toBe(false);
      whole += r.body;
      next = r.head.match(/tiffin "(pg_[^"]+)" for the next/)?.[1];
    }
    expect(whole).toBe(html);
    expect((await w.call('tiffin_pages', { tiffin: `${id} app.js` })).body).toBe('let a = 1');
    expect((await w.call('tiffin_pages', { tiffin: `${id} data` })).body).toBe('{"tide":1}');
  });

  it('reads and joins no one else\'s page, and no journal the app was not let into', async () => {
    const w = await world();
    const id = await w.made(floorPage('<p>mine</p>'));
    const read = await w.call('tiffin_pages', { tiffin: id }, OTHER);
    expect(read.bad).toBe(true);
    expect(read.body).toBe('');
    expect((await w.call('publish_page', { tiffin: id, title: 'Theirs', html: floorPage('<p>x</p>') }, OTHER)).bad).toBe(true);
    w.raw.prepare("UPDATE pages SET origin = 'journal' WHERE id = ?").run(id);
    expect((await w.call('tiffin_pages', { tiffin: id })).head).toMatch(/did not let this app read or draft the journal/);
  });
});

/*
 * Owner 2026-12-22: 40 works with a new score to go on their own links, and the app's list had no update_page. What it can
 * send, publish_page with a page's id as tiffin, makes a take of it; with the word update after the id, it changes the page.
 */
describe('a page changed in place from an old list', () => {
  const b64 = (t: string): string => Buffer.from(t).toString('base64');
  const linkOf = (r: { head: string }): string => r.head.match(/https:\/\/\S+[?&]k=[\w.-]+/)![0];
  const scored = { data: { bpm: 96 }, assets: [{ name: 'audio/score.json', base64: b64('"the first"') }, { name: 'audio/tap.json', base64: b64('"a tap"') }] };
  const html = floorPage('<script>fetch("audio/score.json"); fetch("audio/tap.json")</script>');

  it('is told how, beside the pages it lists', async () => {
    const w = await world();
    await w.made(html);
    expect((await w.call('tiffin_pages', { tiffin: 'Tides' })).head).toMatch(/publish_page with "pg_\.\.\. update: what changed" as tiffin/);
  });

  it('keeps its id, its link, its data and the files not sent; the file sent takes the place of the old', async () => {
    const w = await world();
    const first = await w.call('publish_page', { subject: 'Tides', title: 'Low tide', html, ...scored }, EDITS), id = idOf(first);
    const out = await w.call('publish_page', { tiffin: `${id} update: 새 음원, A new score`, title: 'Low tide', html, assets: [{ name: 'audio/score.json', base64: b64('"the second"') }] }, EDITS);
    expect(out.bad).toBe(false);
    expect([idOf(out), linkOf(out)]).toEqual([id, linkOf(first)]);
    await pressKeep(w.env, id);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 1 });
    expect([w.file(id, 'audio/score.json'), w.file(id, 'audio/tap.json')]).toEqual(['"the second"', '"a tap"']);
    expect((await w.call('tiffin_pages', { tiffin: `${id} data` }, EDITS)).body).toBe('{"bpm":96}');
    expect(w.raw.prepare('SELECT message FROM page_versions WHERE page_id = ? ORDER BY version DESC LIMIT 1').get(id)).toEqual({ message: '새 음원, A new score' });
    expect(w.raw.prepare('SELECT lounge_at FROM pages WHERE id = ?').get(id)).toEqual({ lounge_at: null });
  });

  it('says in the history which app changed it, where it gave no word on what', async () => {
    const w = await world(), id = await w.made(html);
    expect((await w.call('publish_page', { tiffin: `${id} update`, title: 'Low tide', html }, EDITS)).bad).toBe(false); await pressKeep(w.env, id);
    expect(w.raw.prepare('SELECT message FROM page_versions WHERE page_id = ? ORDER BY version DESC LIMIT 1').get(id)).toEqual({ message: 'Changed from ChatGPT' });
  });

  it('is refused to an app not let change pages, by the call or by an upload\'s then, and for a page of someone else', async () => {
    const w = await world(), id = await w.made(html), sent = { tiffin: `${id} update: x`, title: 'Low tide', html: floorPage('<p>other</p>') };
    expect((await w.call('publish_page', sent)).head).toMatch(/did not let this app change pages/);
    expect((await w.call('publish_page', sent, OTHER)).head).toMatch(/Only the person a page was made for can change it/);
    const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + GPT, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'start_page_upload', arguments: { kind: 'html', then: { tool: 'publish_page', arguments: { ...SAID, tiffin: sent.tiffin, title: 'Low tide' } } } } }) }), w.env as never);
    expect(JSON.stringify(await r.json())).toMatch(/did not let this app change pages/);
    expect((await w.call('tiffin_pages', { tiffin: id })).body).toBe(html);
  });
});

/*
 * What came after OLD, each with how an app holding OLD does it now, or REFRESH where it cannot until its person presses
 * Refresh. A tool or a publish_page argument added later fails here until it is given one: a read goes through tiffin_pages,
 * a write through publish_page, never a write through a tool marked as reading.
 */
const REFRESH = 'refresh';
const SINCE: Record<string, string> = {
  get_page_source: 'tiffin_pages tiffin "pg_..."', 'publish_page.take_of': 'publish_page tiffin "pg_..."',
  take_ask: 'tiffin_pages tiffin "ak_..."', 'publish_page.ask': 'publish_page tiffin "ak_..."',
  update_page: 'publish_page tiffin "pg_... update: what changed"', 'publish_page.keep': 'declared in the head (tiffin-keep)', 'publish_page.model': 'publish_page meta.model', 'publish_page.thinking': 'declared in the head (tiffin-made-with)',
  ...Object.fromEntries(['group_tiffins', 'find_capabilities', 'get_model_guide', 'find_in_lounge', 'read_comments', 'comment_page', 'notice_page', 'copy_template', 'publish_page.brand_kit', 'publish_page.lounge', 'publish_page.upload_id', 'publish_page.category', 'publish_page.tags', 'publish_page.audience',
    'publish_page.keep_as_is', 'publish_page.appeal', 'publish_page.private', 'publish_page.spin_off', 'publish_page.made_from', 'publish_page.edits', 'publish_page.change_description', 'publish_page.for_whom', 'publish_page.commerce', 'publish_page.provenance', 'publish_page.repo', 'publish_page.slides', 'publish_page.open_source', 'publish_page.build_meta', 'publish_page.translations', 'list_page_versions', 'get_page_version', 'revert_page', 'delete_page', 'restore_page',
    'start_page_upload', 'append_page_chunk', 'open_page', 'page_action', 'page_status', 'squirrel_inbox', 'squirrel_draft', 'squirrel_events', 'squirrel_note'].map((n) => [n, REFRESH])),
};

describe('what is added after an app connected', () => {
  it('names how an old list reaches it, or that it waits for Refresh', async () => {
    const w = await world();
    // The list carries the core alone since 2026-12-28: every tool off it is read from the catalogue find_capabilities kind tools gives, so a tool added still fails here until it is accounted for.
    const now = (await w.everything()).flatMap((t) => (t.name === 'publish_page' ? Object.keys(t.inputSchema.properties).filter((k) => !OLD.publish_page!.args.includes(k)).map((k) => `publish_page.${k}`) : OLD[t.name] ? [] : [t.name]));
    expect(now.filter((n) => !(n in SINCE))).toEqual([]);
    expect(Object.keys(SINCE).filter((n) => !now.includes(n))).toEqual([]);
  });
});
