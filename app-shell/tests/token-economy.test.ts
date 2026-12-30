import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { CORE_TOOLS } from '../src/connector/mcp/list.js';
import { MORE } from '../src/worker.js';
import { deltaOf, loopOf, seenOf, type Seen } from '../src/page/delta.js';
import type { Preview } from '../src/page/preview.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';
import { sentTo } from './box.js';
import { twinWorld } from './twin-world.js';

/*
 * Token economy (2026-12-28, the TokenEconomizer pattern: #11 of the 15 references):
 * - the list carries the core tools alone (CORE_TOOLS, 15 at most); every other tool answers tools/call by its name the
 *   same, and find_capabilities kind tools names it with one line, about "tools: <name>" giving its description and
 *   input schema — so a host that loads every schema up front carries the core only;
 * - the failure loop guard: a worst-first row that stood unchanged from the preview before is flagged once (loop_guard)
 *   and its exact fix is not told again — change the approach, or decide to go on as it is.
 */
const ORIGIN = 'https://staging.tiffin.club', T = 't'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
type Tool = { name: string; description: string; inputSchema: { type?: string; properties?: Record<string, unknown>; required?: string[] } };
type Out = { tools?: Tool[]; content?: { type: string; text?: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };

/** The connector as staging serves it: C-Side bound, works going to the Lounge by themselves, no datasets, no journal. */
async function connector(extra: Record<string, unknown> = {}, method = 'tools/list', params: object = {}): Promise<Out> {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p', 'p@x', 'p', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p', 'c_1', ?)").run(await sha(T), Date.now() + 600_000);
  const env = { DB: db, APP_ORIGIN: ORIGIN, LOUNGE_BY_ITSELF: 'on', ...(extra.CSIDE === undefined ? { CSIDE: {} } : extra), ...extra };
  const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), env as never);
  return ((await r.json()) as { result?: Out; error?: { code: number; message: string } }).result!;
}
const askCap = async (args: object, extra: Record<string, unknown> = {}): Promise<unknown> => JSON.parse(((await connector(extra, 'tools/call', { name: 'find_capabilities', arguments: args })).content![0]!.text!)! as string);
const textOf = (o: Out): string => (o.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('\n');

describe('the tool list carries the core alone (2026-12-28, token economy)', () => {
  it('lists 14 tools without the eyes, 15 with them: the core every work goes through, none more', async () => {
    const on = (await connector()).tools!;
    expect([...on.map((t) => t.name)].sort()).toEqual([...CORE_TOOLS].sort());
    expect(on.length).toBeLessThanOrEqual(15);
    expect(on.map((t) => t.name)).toEqual(expect.arrayContaining(['find_capabilities', 'get_model_guide', 'find_in_lounge', 'my_tiffins', 'preview_page', 'publish_page', 'update_page', 'get_page_source', 'set_page_data', 'take_ask', 'open_page', 'page_action', 'start_page_upload', 'append_page_chunk', 'page_status']));
    const off = (await connector({ CSIDE: null })).tools!;
    expect(off.map((t) => t.name)).not.toContain('preview_page');
    expect(off.length).toBe(14);
    // No dataset tool without datasets, and none of the on-demand ones (the journal's included) where MORE hands them in.
    const bare = (await connector({ CSIDE: null, DATASETS: 'off' })).tools!;
    expect(bare.filter((t) => /dataset|squirrel|version|template|notice|comment/.test(t.name))).toEqual([]);
    const full = (await connector({ DATASETS: 'on', MORE })).tools!;
    expect([...full.map((t) => t.name)].sort()).toEqual([...CORE_TOOLS].sort());
  });

  it('holds the budget it came for: the whole list, descriptions and schemas together, is a fraction of the catalogue', async () => {
    const listed = (await connector()).tools!, all = ((await askCap({ kind: 'tools', about: 'all' })) as { tools: Tool[] }).tools;
    expect(all).toHaveLength(29);
    // Every listed description is short of the 4,096-character cut; preview_page says its whole contract in under 2,100 (2,972 before).
    for (const t of listed) expect(t.description.length, t.name).toBeLessThan(4096);
    expect(listed.find((t) => t.name === 'preview_page')!.description.length).toBeLessThan(2100);
    expect(listed.find((t) => t.name === 'preview_page')!.description).toMatch(/publish_page does not wait for it/);
    expect(listed.find((t) => t.name === 'preview_page')!.description).toMatch(/NO_AUDIO_ASSET/);
    expect(listed.find((t) => t.name === 'preview_page')!.description).toMatch(/worst-first/);
    expect(listed.find((t) => t.name === 'preview_page')!.description).toMatch(/delta/);
    expect(listed.find((t) => t.name === 'preview_page')!.description).toMatch(/loop_guard/);
    // What the list costs against the whole catalogue: descriptions at most 78% of them (75% until append_page_chunk was listed, #1650), and at most 15 tools of the 29.
    const desc = listed.reduce((n, t) => n + t.description.length, 0), allDesc = all.reduce((n, t) => n + t.description.length, 0);
    expect(desc).toBeLessThan(allDesc * 0.78);
    expect(JSON.stringify({ tools: listed }).length).toBeLessThan(JSON.stringify({ tools: all }).length * 0.87);
  });
});

describe('find_capabilities kind tools: the catalogue, on demand', () => {
  it('names every tool off the list with one line each, and the listed core', async () => {
    const listed = (await connector()).tools!.map((t) => t.name);
    const cat = (await askCap({ kind: 'tools' })) as { listed: string[]; on_demand: { name: string; what: string }[]; how: string };
    expect(cat.listed).toEqual(listed);
    const off = cat.on_demand.map((t) => t.name);
    expect(off).toEqual(expect.arrayContaining(['group_tiffins', 'notice_page', 'copy_template', 'list_page_versions', 'get_page_version', 'revert_page', 'delete_page', 'restore_page', 'tiffin_pages', 'look_at_page', 'watch_video', 'read_brand_kit', 'comment_page', 'read_comments']));
    expect(off.filter((n) => listed.includes(n))).toEqual([]);
    for (const t of cat.on_demand) expect(t.what.length, t.name).toBeGreaterThan(20);
    expect(cat.how).toMatch(/tools\/call by its name/);
    expect(cat.how).toMatch(/tools: <name>/);
    // Without C-Side the eyes are not there; datasets' tools only where datasets are on.
    const bare = (await askCap({ kind: 'tools' }, { CSIDE: null, DATASETS: 'off' })) as { on_demand: { name: string }[] };
    expect(bare.on_demand.map((t) => t.name)).not.toEqual(expect.arrayContaining(['look_at_page']));
    expect(bare.on_demand.filter((t) => t.name.includes('dataset'))).toEqual([]);
    const withData = (await askCap({ kind: 'tools' }, { DATASETS: 'on' })) as { on_demand: { name: string }[] };
    expect(withData.on_demand.map((t) => t.name)).toEqual(expect.arrayContaining(['list_datasets', 'get_dataset', 'create_dataset', 'write_dataset_rows', 'delete_dataset']));
  });

  it('gives one tool\'s description and input schema on ask: the same object the list gives a listed one, about "tools: <name>"', async () => {
    const listed = (await connector()).tools!;
    for (const name of ['publish_page', 'preview_page', 'list_page_versions', 'tiffin_pages']) {
      const got = (await askCap({ kind: 'tools', about: name })) as Tool;
      expect([got.name, typeof got.description, got.inputSchema?.type], name).toEqual([name, 'string', 'object']);
      const onList = listed.find((t) => t.name === name);
      if (onList) expect(got, name).toEqual(onList);
    }
    const gv = (await askCap({ about: 'tools: get_page_version' })) as Tool;
    expect(gv.name).toBe('get_page_version');
    expect(gv.inputSchema.required).toEqual(['id']);
    // A name the connector has not got: said so, with every name there is.
    const no = (await askCap({ kind: 'tools', about: 'no_such_tool' })) as { error: string; tools: string[] };
    expect(no.error).toMatch(/no tool named "no_such_tool"/i);
    expect(no.tools).toEqual(expect.arrayContaining(['publish_page', 'list_page_versions', 'look_at_page']));
  });

  it('answers a tool off the list by tools/call all the same: the page\'s history and pages of its tiffin, never listed', async () => {
    const w = await twinWorld();
    const made = await w.page('staging', 'Tides', 'Low tide');
    const r = await w.send('staging', '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + 'tok-staging-p1'.padEnd(32, '0'), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'list_page_versions', arguments: { id: made.id } } }) });
    const out = (await r.json()) as { result?: Out; error?: { code: number; message: string } };
    expect(out.error).toBeUndefined();
    expect(textOf(out.result!)).toMatch(/^version 1 \(now\)/);
    const pages = await w.tool('staging', 'tiffin_pages', { tiffin: made.id });
    expect(pages.error).toBe(false);
    expect(pages.text).toContain(made.id);
    // A dataset tool with datasets off is still refused as unknown (-32602), as it always was.
    const noData = await w.send('staging', '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + 'tok-staging-p1'.padEnd(32, '0'), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'list_datasets', arguments: {} } }) });
    expect(((await noData.json()) as { error?: { code: number } }).error?.code).toBe(-32602);
  });
});

describe('failure loop guard: a worst-first row that repeated unchanged', () => {
  const prev = (o: Partial<Seen> = {}): Seen => ({ at: Date.parse('2026-12-28T07:20:00Z'), title: 'tide', frameMs: 18.4, passed: 5, of: 8, failed: ['sound'], worst: 2, worstKeys: ['sound: no_audio_asset', 'leads_on: it links nowhere'], streaks: { 'sound: no_audio_asset': 1, 'leads_on: it links nowhere': 1 }, refused: false, slop: false, pacing: 0, genre: 'editorial', ...o });

  it('keeps a streak for each row in seenOf, and flags the rows that stood unchanged once in loopOf', () => {
    const cur = prev({ streaks: { 'sound: no_audio_asset': 2, 'leads_on: it links nowhere': 2 } });
    const g = loopOf(prev(), cur)!;
    expect(g.repeated_worst).toEqual(['sound: no_audio_asset', 'leads_on: it links nowhere']);
    expect(g.rounds).toBe(2);
    expect(g.said).toMatch(/^Loop guard: the same worst-first row repeated unchanged since your last preview \(sound: no_audio_asset; leads_on: it links nowhere\), 2 previews running\./);
    expect(g.said).toMatch(/Try a different approach, or decide to go on as it is\./);
    // A first preview, and one where every row changed, have no guard.
    expect(loopOf(null, cur)).toBeNull();
    expect(loopOf(prev(), prev({ worstKeys: ['media: no photograph'], streaks: { 'media: no photograph': 1 } }))).toBeNull();
    // Unchanged a third time: the streak keeps counting.
    const three = prev({ streaks: { 'sound: no_audio_asset': 3, 'leads_on: it links nowhere': 3 } });
    expect(loopOf(cur, three)!.rounds).toBe(3);
    // seenOf carries the streak on from the last preview: a key that stayed goes up, a new one starts at 1.
    const frame = { at: 1.5, shot: '', words: 'Tide', moved: 0.1, flat: false } as unknown as Preview['frames'][number];
    const preview = (keys: string[]): Preview => ({ abroad: null, apart: [], frames: [frame], first: null, untouchable: false, refused: null, stops: null, once: [], measured: true, found: [], cut: false, frameMs: 9, quality: { checks: [], asks: [], score: { passed: 1, of: 1 }, genre: 'editorial' } as unknown as Preview['quality'], slop: null, pacing: { issues: [] } as unknown as Preview['pacing'], worst: keys.map((problem) => ({ problem, where: 'w', fix: 'f' })) });
    const p1 = seenOf(preview(['sound: no_audio_asset']), 1, 'tide');
    expect(p1.streaks).toEqual({ 'sound: no_audio_asset': 1 });
    const p2 = seenOf(preview(['sound: no_audio_asset', 'media: no photograph']), 2, 'tide', p1);
    expect(p2.streaks).toEqual({ 'sound: no_audio_asset': 2, 'media: no photograph': 1 });
    expect(loopOf(p1, p2)!.repeated_worst).toEqual(['sound: no_audio_asset']);
    // The delta still compares the numbers as before, beside the guard.
    expect(deltaOf(p1, p2)!.worst).toEqual({ before: 1, after: 2, resolved: 0, added: 1 });
  });
});

type Sent = { loads: { steps: Record<string, unknown>[] }[] };
type Said = { content: { type: string; text?: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };
const JPG = '/9j/AAAA';
const text = (r: Said): string => r.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');

/** The mock box of tests/genre-delta.test.ts: a look that answers with the steps it was asked for, frame time set. */
async function boxWorld() {
  const { db, raw } = d1(), kept = new Map<string, Uint8Array>(), state = { frames: 18.4 };
  const bytes = (v: unknown): Uint8Array => (v instanceof Uint8Array ? v : new TextEncoder().encode(String(v)));
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, bytes(v)); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.length, httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => new TextDecoder().decode(o) } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept].filter(([k]) => k.startsWith(o.prefix)).map(([key, v]) => ({ key, size: v.length })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); }, head: async () => null,
  };
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T), Date.now() + 3_600_000);
  const fetchBox = (b: Sent): Response => Response.json({ outs: [{ ok: true, outputs: b.loads[0]!.steps.map((s) => {
    const e = String(s.eval ?? '');
    return s.shot ? JPG : s.touch ? [[10, 10], [80, 20]] : e.includes('tiffinseek') ? [1.5, false] : e.includes('checkVisibility') ? 'The shortest day' : e.includes('__tiffinT0') ? 7 : e.includes('__tiffinFrames') ? state.frames : [];
  }), errors: [], asked: [], seen: b.loads[0]!.steps.filter((s) => s.shot).map((_, i) => ({ moved: i ? 0.25 : null, flat: false })) }] });
  const CSIDE = { fetch: async (_: string, init: RequestInit) => fetchBox(await sentTo(init) as unknown as Sent) };
  const ASSETS = { fetch: async (r: Request) => new Response(readFileSync(new URL('../web/public' + new URL(r.url).pathname, import.meta.url)), { headers: { 'content-type': 'image/jpeg' } }) };
  const env = { DB: db, R2: r2, CSIDE, APP_ORIGIN: ORIGIN, ASSETS };
  const call = async (args: object): Promise<Said> => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'preview_page', arguments: args } }) }), env as never)).json()) as { result: Said }).result;
  return { call, state };
}

describe('loop guard in the preview_page answer', () => {
  const A = '<!doctype html><html><head><title>Tide table</title></head><body><h1 style="font-size:40px">Tide</h1><p>The shortest day</p></body></html>';
  const B = '<!doctype html><html><head><title>Tide table</title></head><body><h1 style="font-size:40px">Tide</h1><p>The shortest day</p><img src="a.jpg"><a href="https://example.org/tide">Source</a><audio src="rain.mp3"></audio></body></html>';
  /** A real recording as the file's bytes: an ID3 header and past the wake-clip length (the gate reads the bytes, G3f/G3g). */
  const RECORDING = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(1200, 0x21)]).toString('base64');

  it('flags a repeated row once on the second preview, stops telling its exact fix, and steps aside once the page changes', async () => {
    const w = await boxWorld();
    const one = await w.call({ html: A });
    expect(one.structuredContent).not.toHaveProperty('loop_guard');
    expect(text(one)).not.toMatch(/Loop guard:/);
    const keys = (one.structuredContent!.worst as { problem: string }[]).map((x) => x.problem.slice(0, 44).toLowerCase());
    expect(keys.length).toBeGreaterThan(0);
    const fix = (one.structuredContent!.worst as { fix: string }[])[0]!.fix;
    expect(text(one)).toContain(`exact fix: ${fix}`);

    // The same page, previewed again with nothing changed: the same row stood, so the guard speaks and the fix is not told again.
    const two = await w.call({ html: A });
    const guard = two.structuredContent!.loop_guard as { repeated_worst: string[]; rounds: number; said: string };
    expect(guard.repeated_worst).toEqual(keys);
    expect(guard.rounds).toBe(2);
    expect(guard.said).toMatch(/^Loop guard: the same worst-first row repeated unchanged since your last preview/);
    expect(text(two)).toContain('Loop guard: the same worst-first row repeated unchanged');
    expect(text(two)).not.toContain(`exact fix: ${fix}`);
    expect(text(two)).toContain('unchanged since your last preview (loop guard): try a different approach');
    expect(text(two)).not.toMatch(/^Fix this first:/);
    // The measured numbers are still the numbers it measured.
    expect(two.structuredContent!.worst).toEqual(one.structuredContent!.worst);
    expect(two.structuredContent!.delta).toMatchObject({ direction: 'same' });

    // The page changed and most rows went: only the row that still stands is guarded, the delta reads better, and the fix
    // of what is left is not told again.
    w.state.frames = 5.8;
    const three = await w.call({ html: B, assets: [{ name: 'a.jpg', base64: btoa('x') }, { name: 'rain.mp3', base64: RECORDING }] });
    const left = (three.structuredContent!.loop_guard as { repeated_worst: string[] }).repeated_worst;
    expect(left.length).toBeGreaterThan(0);
    expect(left.length).toBeLessThan(keys.length);
    for (const k of left) expect(keys).toContain(k);
    expect((three.structuredContent!.delta as { direction: string }).direction).toBe('better');
    // Everything resolved: no worst-first row is left, and so no guard.
    const B2 = B.replace('</body>', '<button type="button">Go</button></body>'), media = [{ name: 'a.jpg', base64: btoa('x') }, { name: 'rain.mp3', base64: RECORDING }];
    const w2 = await boxWorld();
    w2.state.frames = 5.8;
    const solved = await w2.call({ html: B2, assets: media });
    expect(solved.structuredContent!.worst).toEqual([]);
    const none = await w2.call({ html: B2.replace('<body>', '<body><!-- second -->'), assets: media });
    expect(none.structuredContent).not.toHaveProperty('loop_guard');
    expect(text(none)).not.toMatch(/Loop guard:/);
  });
});
