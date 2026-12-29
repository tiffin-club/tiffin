import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { asks } from '../src/ask/asks.js';
import { mcp } from '../src/connector/mcp.js';
import { pages } from '../src/page/bundle.js';
import { copyIdOf, shareCopy } from '../src/page/copy.js';
import { allowRemix } from '../src/page/remix.js';
import { sentTo } from './box.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';
import { pressKeep } from './press-keep.js';

/*
 * A work made from another names that one's files as its html did, and they come with it (src/page/bundle.ts carried): an agent
 * sends the html it changed, and the pictures and sounds of the original play in it, in the preview as where it is kept.
 */
const ORIGIN = 'https://staging.tiffin.club';
const hex = (t: string): string => createHash('sha256').update(t).digest('hex');
/** A picture told from another by its last byte. */
const png = (n: number): string => Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, n]).toString('base64');
type Out = { content: { type: string; text?: string }[]; isError?: boolean; structuredContent?: { page?: string } };
type Box = { page?: string; files: { name: string; base64: string }[]; loads: { steps: Record<string, unknown>[] }[] };
/** Each step answered by what it is, as the browser does. */
const ANSWERS = (b: Box): Response => Response.json({ outs: b.loads.map(({ steps }) => ({ ok: true, errors: [], asked: [], seen: steps.filter((s) => s.shot).map((_, i) => ({ moved: i ? 0.25 : null, flat: false })), outputs: steps.map((s) => { const e = String(s.eval ?? '');
  return s.shot ? '/9j/AAAA' : s.touch ? [[10, 10], [80, 20]] : e.includes('tiffinseek') ? [1.5, false] : e.includes('checkVisibility') ? 'Ben' : e.includes('__tiffinT0') ? 7 : e.includes('__tiffinFrames') ? 4 : []; }) })) });
async function world() {
  const { db, raw } = d1(), kept = new Map<string, Uint8Array>(), sent: Box[] = [];
  const etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex'), dec = (b: Uint8Array): string => new TextDecoder().decode(b);
  const R2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : new TextEncoder().encode(String(v))); return { etag: etag(k) }; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, etag: etag(k), httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => dec(o), json: async () => JSON.parse(dec(o)), body: new Blob([o.slice()]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength, etag: etag(key) })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const p of ['Ana', 'Ben']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(hex(`cookie-of-${p}-123456`), p, Date.now() + 3_600_000);
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, 'c_1', ?)").run(hex(p.padEnd(32, '0')), p, Date.now() + 3_600_000);
  }
  // A box that plays whatever it is sent and finds nothing in it.
  const CSIDE = { fetch: async (_: string, init: RequestInit) => { const b = await sentTo(init) as unknown as Box; sent.push(b); return ANSWERS(b); } };
  const env = { DB: db, R2, APP_ORIGIN: ORIGIN, PAGES_PER_DAY: 'off', LOOKS_PER_DAY: 'off', VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
  const ai = async (who: string, name: string, args: object): Promise<Out> => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + who.padEnd(32, '0'), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env as never)).json()) as { result: Out }).result;
  const app = async (who: string, path: string, body?: object) => { const rq = new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { cookie: `tf_sess=cookie-of-${who}-123456`, 'x-tiffin': '1', 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }); return ((await asks(rq.clone(), env as never)) ?? (await pages(rq, env as never))!).json() as Promise<Record<string, never>>; };
  const put = async (who: string, more: object): Promise<string> => { const r = await ai(who, 'publish_page', { subject: 'Boats', title: `Boat ${kept.size}`, ...more }), id = /id: (pg_[a-z0-9]+)/.exec(text(r))?.[1]; if (!id) throw new Error(text(r)); return id; };
  /** A page's files, each by its last byte. */
  const files = (id: string): Record<string, number> => Object.fromEntries([...kept].filter(([k]) => k.startsWith(`pages/${id}/assets/`)).map(([k, v]) => [k.slice(`pages/${id}/assets/`.length), v.at(-1)!]));
  /** Ana's boat in the Lounge, open to spin-offs: its own id, and the one it plays by there. */
  const boat = async (more: object = {}): Promise<[string, string]> => { const id = await put('Ana', { html: BOAT('Ana'), assets: [{ name: 'assets/sun.png', base64: png(1) }, { name: 'sound/oar.png', base64: png(2) }], data: { port: 'Lisbon' }, ...more }); await shareCopy(env as never, 'Ana', id); await allowRemix(db, 'Ana', id, true); return [id, await copyIdOf(id)]; };
  /** Whether tiffin's browser is there to play a page before it goes up. */
  const eyes = (on: boolean): void => { Object.assign(env, { CSIDE: on ? CSIDE : undefined }); };
  return { ai, app, put, files, boat, kept, sent, env, raw, eyes };
}
const text = (o: Out): string => o.content.map((c) => c.text ?? '').join('\n');
const BOAT = (name: string): string => floorPage(`<img src="assets/sun.png" alt="A low sun"><p>${name}</p>`);

describe('a work made from another', () => {
  it('has the files its html names of that one, with those its script may, and none of its data', async () => {
    const w = await world(), [, c] = await w.boat(), id = await w.put('Ben', { html: BOAT('Ben'), made_from: c });
    expect(w.files(id)).toEqual({ 'sun.png': 1, 'sound/oar.png': 2 });
    expect(new TextDecoder().decode(w.kept.get(`pages/${id}/data.json`))).not.toContain('Lisbon');
  });
  it('keeps a file of its own where it sent one of that name', async () => {
    const w = await world(), [, c] = await w.boat();
    expect(w.files(await w.put('Ben', { html: BOAT('Ben'), assets: [{ name: 'sun.png', base64: png(9) }], made_from: c }))).toEqual({ 'sun.png': 9, 'sound/oar.png': 2 });
  });
  it('brings none where it names none', async () => {
    const w = await world(), [, c] = await w.boat();
    expect(w.files(await w.put('Ben', { html: floorPage('<p>Drawn anew</p>'), made_from: c }))).toEqual({});
  });
  it('names who the pictures it brought are by, as the original did, and what its maker says besides', async () => {
    const w = await world(), [, c] = await w.boat({ provenance: { attribution: 'Photograph by Rui Reis' } });
    const credits = async (more: object) => (w.raw.prepare('SELECT provenance FROM page_terms WHERE page_id = ?').get(await w.put('Ben', { made_from: c, ...more })) as { provenance: string | null } | undefined)?.provenance ?? null;
    expect(JSON.parse((await credits({ html: BOAT('Ben'), provenance: { disclosure: 'The name is drawn' } }))!)).toEqual({ attribution: 'Photograph by Rui Reis', disclosure: 'The name is drawn' });
    expect(JSON.parse((await credits({ html: BOAT('Bo'), provenance: { attribution: 'Photograph by Rui Reis, cropped' } }))!)).toEqual({ attribution: 'Photograph by Rui Reis, cropped' });
    expect(await credits({ html: floorPage('<p>Drawn anew</p>') })).toBeNull();
  });
  it('has the files of the version it was made from, and none that came to it since', async () => {
    const w = await world(), [a, c] = await w.boat();
    // Changed on its own page alone: the Lounge plays it as it was.
    await w.ai('Ana', 'update_page', { id: a, html: BOAT('Ana again'), assets: [{ name: 'sun.png', base64: png(5) }], change_description: 'Another sun' }); await pressKeep(w.env as never, a);
    const was = w.files(c)['sun.png'];
    expect(w.files(await w.put('Ben', { html: BOAT('Ben'), made_from: c }))['sun.png']).toBe(was);
    expect(w.files(await w.put('Ana', { html: BOAT('First'), made_from: `${a}@1`, private: true }))['sun.png']).toBe(1);
    expect(w.files(await w.put('Ana', { html: BOAT('Second'), made_from: a, private: true }))['sun.png']).toBe(5);
  });
  it('has them where only the ask says what it was made from', async () => {
    const w = await world(), [, c] = await w.boat(), { ask } = await w.app('Ben', `/api/pages/${c}/asks`, { words: 'Put my name on it' }) as unknown as { ask: { id: string } };
    await w.ai('Ben', 'take_ask', { id: ask.id });
    expect(w.files(await w.put('Ben', { html: BOAT('Ben'), ask: ask.id, change_description: 'Ben on it' }))).toEqual({ 'sun.png': 1, 'sound/oar.png': 2 });
  });
  it('is previewed with them, and goes up as it was previewed, with nothing sent but its html', async () => {
    const w = await world(), [, c] = await w.boat(), page = { html: BOAT('Ben'), made_from: c }; w.eyes(true);
    const look = await w.ai('Ben', 'preview_page', page); expect(look.isError, text(look)).toBeFalsy();
    expect(w.sent[0]!.files.map((f) => f.name).sort()).toEqual(['sound/oar.png', 'sun.png']);
    expect(text(await w.ai('Ben', 'publish_page', { subject: 'Boats', title: 'Mine', ...page }))).not.toContain('it has not been through preview_page');
  });
  it('is not previewed as made from what its maker keeps closed', async () => {
    const w = await world(), [a, c] = await w.boat(); await allowRemix(w.env.DB, 'Ana', a, false); w.eyes(true);
    const r = await w.ai('Ben', 'preview_page', { html: BOAT('Ben'), made_from: c });
    expect(r.isError).toBe(true); expect(text(r)).toMatch(/made_from takes a page of theirs/); expect(w.sent).toEqual([]);
  });
  it('is told of, where its code is read and where an ask is taken, that they come with it', async () => {
    const w = await world(), [, c] = await w.boat(), read = text(await w.ai('Ben', 'get_page_source', { id: c }));
    expect(read).toMatch(/publish_page with made_from pg_[a-z0-9]+/); expect(read).toMatch(/its files come with it/i); expect(read).not.toContain('copy_template');
  });
});

describe('a work made from another by what changes in it', () => {
  const EDIT = [{ find: '<p>Ana</p>', put: '<p>Ben</p>' }];
  const html = (w: Awaited<ReturnType<typeof world>>, id: string): string => new TextDecoder().decode(w.kept.get(`pages/${id}/index.html`));
  it('is the original with that in it and its files, and leaves the original as it is', async () => {
    const w = await world(), [a, c] = await w.boat(), was = html(w, a), id = await w.put('Ben', { made_from: c, edits: EDIT });
    expect(html(w, id)).toContain('<p>Ben</p>'); expect(html(w, id)).not.toContain('<p>Ana</p>'); expect(html(w, id)).toContain('A low sun');
    expect(w.files(id)).toEqual({ 'sun.png': 1, 'sound/oar.png': 2 }); expect([html(w, a), html(w, c)]).toEqual([was, was]);
  });
  it('may change a text file of it too', async () => {
    const w = await world(), js = (s: string): string => Buffer.from(s).toString('base64');
    const [, c] = await w.boat({ html: floorPage('<p>Ana</p><script src="assets/sail.js"></script>'), assets: [{ name: 'assets/sail.js', base64: js("document.title = 'white';") }, { name: 'assets/sun.png', base64: png(1) }] });
    const id = await w.put('Ben', { made_from: c, edits: [...EDIT, { file: 'sail.js', find: 'white', put: 'violet' }] });
    expect(new TextDecoder().decode(w.kept.get(`pages/${id}/assets/sail.js`))).toBe("document.title = 'violet';"); expect(w.files(id)).toHaveProperty('sun.png', 1);
  });
  it('comes to the ask it was made for, and sent again is answered with the same work', async () => {
    const w = await world(), [, c] = await w.boat(), { ask } = await w.app('Ben', `/api/pages/${c}/asks`, { words: 'Put my name on it' }) as unknown as { ask: { id: string } };
    const told = text(await w.ai('Ben', 'take_ask', { id: ask.id })); expect(told).toMatch(/publish_page, made_from pg_[a-z0-9]+ and ask ak_[a-z0-9]+\.[\s\S]*Send edits, only what changes/);
    const send = { subject: 'Boats', title: 'Mine', made_from: c, ask: ask.id, edits: EDIT, change_description: 'Ben on it' }, one = await w.ai('Ben', 'publish_page', send), two = await w.ai('Ben', 'publish_page', send);
    expect(one.structuredContent?.page).toMatch(/^pg_/); expect(two.structuredContent?.page).toBe(one.structuredContent?.page);
    expect(w.raw.prepare('SELECT state, made_id FROM asks WHERE id = ?').get(ask.id)).toEqual({ state: 'done', made_id: one.structuredContent?.page });
  });
  it('is previewed so, and goes up as it was previewed', async () => {
    const w = await world(), [, c] = await w.boat(); w.eyes(true);
    const page = { made_from: c, edits: EDIT }, look = await w.ai('Ben', 'preview_page', page); expect(look.isError, text(look)).toBeFalsy();
    expect(w.sent[0]!.page).toContain('<p>Ben</p>'); expect(w.sent[0]!.files.map((f) => f.name).sort()).toEqual(['sound/oar.png', 'sun.png']);
    expect(text(await w.ai('Ben', 'publish_page', { subject: 'Boats', title: 'Mine', ...page }))).not.toContain('it has not been through preview_page');
    expect(text(await w.ai('Ben', 'publish_page', { subject: 'Boats', title: 'Mine', made_from: c, edits: [{ find: '<p>Ana</p>', put: '<p>Bo</p>' }] }))).toContain('it has not been through preview_page');
  });
  it.each([
    ['with no word of what it is made from', { made_from: undefined }, /made_from/],
    ['beside the whole html', { html: floorPage('<p>x</p>') }, /not both/],
    ['of words that do not stand there', { edits: [{ find: '<p>Zoe</p>', put: '' }] }, /is not there, letter for letter/],
    ['of words that stand there twice', { edits: [{ find: 'section', put: 'div' }] }, /stands \d+ times there/],
    ['of nothing', { edits: [] }, /edits is a list/],
  ])('is not kept, nor previewed, and is told why: %s', async (_, more, why) => {
    const w = await world(), [, c] = await w.boat(), args = { subject: 'Boats', title: 'Mine', made_from: c, edits: EDIT, ...more }, n = w.kept.size;
    const r = await w.ai('Ben', 'publish_page', args); expect(r.isError, text(r)).toBe(true); expect(text(r)).toMatch(why); expect(w.kept.size).toBe(n);
    w.eyes(true); const { subject: _s, title: _t, ...page } = args, look = await w.ai('Ben', 'preview_page', page); expect(look.isError).toBe(true); expect(text(look)).toMatch(why); expect(w.sent).toEqual([]);
  });
  it('is made of what plays, and never of what its maker has not shown yet', async () => {
    const w = await world(), [a, c] = await w.boat();
    await w.ai('Ana', 'update_page', { id: a, edits: [{ find: '<p>Ana</p>', put: '<p>Ana, not shown yet</p>' }], change_description: 'Not yet', hold: true });
    const r = await w.ai('Ben', 'publish_page', { subject: 'Boats', title: 'Mine', made_from: c, edits: [{ find: 'not shown yet', put: 'seen' }] }); expect(text(r)).toMatch(/is not there, letter for letter/);
    expect(html(w, await w.put('Ben', { made_from: c, edits: EDIT }))).toContain('<p>Ben</p>');
  });
  it('is not made of what its maker keeps closed', async () => {
    const w = await world(), [a, c] = await w.boat(); await allowRemix(w.env.DB, 'Ana', a, false);
    const r = await w.ai('Ben', 'publish_page', { subject: 'Boats', title: 'Mine', made_from: c, edits: EDIT }); expect(r.isError).toBe(true); expect(text(r)).toMatch(/made_from takes a page of theirs/);
  });
  it('is told of where a part of the original is looked for', async () => {
    const w = await world(), [, c] = await w.boat();
    expect(text(await w.ai('Ben', 'get_page_source', { id: c, find: ['Ana'] }))).toMatch(/publish_page with made_from pg_[a-z0-9]+ and edits/);
  });
});

describe('publish_page without what every page needs', () => {
  it.each([
    [{}, /needs title and subject \(or tiffin, by its id\) too\. Send the same page again with them\./],
    [{ subject: 'Boats' }, /needs title too\. Send the same page again with it\./],
    [{ title: 'Mine' }, /needs subject \(or tiffin, by its id\) too\. Send the same page again with it\./],
  ])('says all of it at once, before it is asked to be previewed: %j', async (said, why) => {
    const w = await world(), [, c] = await w.boat(), n = w.kept.size; w.eyes(true);
    const r = await w.ai('Ben', 'publish_page', { html: floorPage('<p>Ben</p>'), made_from: c, ...said });
    expect(r.isError).toBe(true); expect(text(r)).toMatch(why); expect(w.kept.size).toBe(n);
  });
});
