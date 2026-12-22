import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { PIECE } from '../src/page/source.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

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
const ORIGIN = 'https://staging.tiffin.club', GPT = 'g'.repeat(32), OTHER = 'o'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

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
  for (const [t, p, scope] of [[GPT, 'pA', 'pages:create'], [OTHER, 'pB', null]] as const) raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, scope) VALUES (?, 'access', ?, 'c_gpt', ?, ?)").run(await sha(t), p, Date.now() + 3_600_000, scope);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, VAULT_SECRET: Buffer.alloc(32, 7).toString('base64') };
  const call = async (name: string, args: Record<string, unknown>, token = GPT) => {
    const has = OLD[name];
    if (!has || Object.keys(args).some((k) => !has.args.includes(k)) || has.required.some((k) => !(k in args))) throw new Error(`an old list cannot send ${name}(${Object.keys(args)})`);
    const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env as never);
    const out = ((await r.json()) as { result: { content: { text: string }[]; isError?: boolean } }).result;
    return { head: out.content[0]!.text, body: out.content[1]?.text ?? '', bad: Boolean(out.isError) };
  };
  const made = async (html: string, more: Record<string, unknown> = {}): Promise<string> => (await call('publish_page', { subject: 'Tides', title: 'Low tide', html, ...more })).head.match(/id: (pg_[a-z0-9]+)/)![1]!;
  const row = (id: string) => raw.prepare('SELECT track_id, take_of FROM pages WHERE id = ?').get(id) as { track_id: string; take_of: string | null };
  const list = async () => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + GPT, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) }), env as never)).json()) as { result: { tools: { name: string; inputSchema: { properties: Record<string, unknown> } }[] } }).result.tools;
  return { raw, call, made, row, list };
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
 * What came after OLD, each with how an app holding OLD does it now, or REFRESH where it cannot until its person presses
 * Refresh. A tool or a publish_page argument added later fails here until it is given one: a read goes through tiffin_pages,
 * a write through publish_page, never a write through a tool marked as reading.
 */
const REFRESH = 'refresh';
const SINCE: Record<string, string> = {
  get_page_source: 'tiffin_pages tiffin "pg_..."', 'publish_page.take_of': 'publish_page tiffin "pg_..."',
  'publish_page.keep': 'declared in the head (tiffin-keep)',
  ...Object.fromEntries(['find_capabilities', 'publish_page.lounge', 'publish_page.upload_id', 'publish_page.category', 'publish_page.tags', 'publish_page.audience',
    'publish_page.keep_as_is', 'publish_page.appeal', 'update_page', 'list_page_versions', 'get_page_version', 'revert_page', 'delete_page', 'restore_page',
    'start_page_upload', 'append_page_chunk', 'open_page', 'page_action', 'page_status', 'squirrel_inbox', 'squirrel_draft', 'squirrel_events', 'squirrel_note'].map((n) => [n, REFRESH])),
};

describe('what is added after an app connected', () => {
  it('names how an old list reaches it, or that it waits for Refresh', async () => {
    const w = await world();
    const now = (await w.list()).flatMap((t) => (t.name === 'publish_page' ? Object.keys(t.inputSchema.properties).filter((k) => !OLD.publish_page!.args.includes(k)).map((k) => `publish_page.${k}`) : OLD[t.name] ? [] : [t.name]));
    expect(now.filter((n) => !(n in SINCE))).toEqual([]);
    expect(Object.keys(SINCE).filter((n) => !now.includes(n))).toEqual([]);
  });
});
