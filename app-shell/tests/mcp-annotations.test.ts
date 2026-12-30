import { MORE } from '../src/worker.js';
import { describe, expect, it } from 'vitest';
import { CORE_TOOLS } from '../src/connector/mcp/list.js';
import { mcp } from '../src/connector/mcp.js';
import { d1 } from './d1.js';

/*
 * P0-4 (2026-12-21): what each listed tool may do, as its annotations tell Claude and ChatGPT, is held here, so a tool
 * that comes to end or bring back over what a person keeps (revert, delete) is marked destructive before it ships, and
 * none drifts. publish_page makes a new page and is not destructive; set_page_data replaces a page's data and each data it
 * had is kept (page_revisions), and update_page replaces a page and each version is kept (revert_page brings it back), so
 * neither is marked (owner 12-21: the approval sheet on every fix).
 */
const ORIGIN = 'https://staging.tiffin.club', TOKEN = 't'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

async function rpc(method: string, params: object, cside: boolean, datasets: boolean): Promise<{ tools?: { name: string; annotations: Record<string, unknown>; inputSchema: { properties: Record<string, unknown> } }[]; content?: { text: string }[] }> {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p', 'p@x', 'p', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p', 'c_1', ?)").run(await sha(TOKEN), Date.now() + 60_000);
  const env = { MORE, DB: db, APP_ORIGIN: ORIGIN, ...(cside ? { CSIDE: {} } : {}), ...(datasets ? { DATASETS: 'on' } : {}) };
  const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), env as never);
  return (await r.json() as { result: { tools?: { name: string; annotations: Record<string, unknown>; inputSchema: { properties: Record<string, unknown> } }[]; content?: { text: string }[] } }).result;
}
const listed = async (cside: boolean, datasets = true) => (await rpc('tools/list', {}, cside, datasets)).tools!;
/** The whole catalogue as find_capabilities kind tools, about "all", hands it over: the core and every tool off the list. */
const catalog = async (cside: boolean, datasets = true) => (JSON.parse((await rpc('tools/call', { name: 'find_capabilities', arguments: { kind: 'tools', about: 'all' } }, cside, datasets)).content![0]!.text) as { tools: { name: string; annotations: Record<string, unknown>; inputSchema: { properties: Record<string, unknown> } }[] }).tools;

const R = 'read', A = 'add', D = 'destructive';
const KIND: Record<string, { k: typeof R | typeof A | typeof D; world: boolean }> = {
  my_tiffins: { k: R, world: false },
  group_tiffins: { k: A, world: false },
  find_capabilities: { k: R, world: false },
  get_model_guide: { k: R, world: false },
  find_in_lounge: { k: R, world: false },
  read_comments: { k: R, world: false },
  comment_page: { k: A, world: true },
  take_ask: { k: A, world: false },
  notice_page: { k: A, world: false },
  copy_template: { k: A, world: false },
  publish_page: { k: A, world: false },
  update_page: { k: A, world: false },
  get_page_source: { k: R, world: false },
  list_page_versions: { k: R, world: false },
  get_page_version: { k: R, world: false },
  revert_page: { k: D, world: false },
  delete_page: { k: D, world: false },
  restore_page: { k: A, world: false },
  start_page_upload: { k: A, world: false },
  append_page_chunk: { k: A, world: false },
  open_page: { k: R, world: false },
  page_action: { k: A, world: false },
  set_page_data: { k: A, world: false },
  list_datasets: { k: R, world: false },
  get_dataset: { k: R, world: false },
  create_dataset: { k: A, world: false },
  write_dataset_rows: { k: D, world: false },
  delete_dataset: { k: D, world: false },
  tiffin_pages: { k: R, world: false },
  page_status: { k: A, world: false },
  squirrel_inbox: { k: A, world: false },
  squirrel_draft: { k: A, world: false },
  squirrel_events: { k: R, world: false },
  squirrel_note: { k: A, world: false },
  preview_page: { k: R, world: false },
  look_at_page: { k: R, world: true },
  watch_video: { k: R, world: true },
  read_brand_kit: { k: R, world: true },
};

describe('every tool says what it may do, listed or on demand', () => {
  const held = (t: { name: string; annotations: Record<string, unknown> }): void => {
    const want = KIND[t.name]!;
    expect([t.name, t.annotations.readOnlyHint]).toEqual([t.name, want.k === R]);
    expect([t.name, t.annotations.openWorldHint]).toEqual([t.name, want.world]);
    // A tool that writes says whether it can end or overwrite what a person keeps; a reading one has nothing to say.
    expect([t.name, t.annotations.destructiveHint]).toEqual([t.name, want.k === R ? undefined : want.k === D]);
    expect(typeof t.annotations.title).toBe('string');
  };
  it('lists the core alone: 14 tools where datasets are hidden (owner 12-21; the core, 2026-12-28), none of them a dataset\'s, and publish takes none', async () => {
    const tools = await listed(false, false);
    expect(tools.length).toBe(14);
    expect([...tools.map((t) => t.name)].sort()).toEqual(CORE_TOOLS.filter((n) => n !== 'preview_page').sort());
    expect(tools.filter((t) => t.name.includes('dataset'))).toEqual([]);
    for (const t of tools) expect([t.name, 'datasets' in (t.inputSchema.properties ?? {})]).toEqual([t.name, false]);
  });
  it('lists 15 with the eyes (preview_page), each held to its kind; the whole catalogue on ask is all 38 (the hooks retired 12-21), each held the same way', async () => {
    expect((await listed(false)).length).toBe(14);
    const tools = await listed(true);
    expect([...tools.map((t) => t.name)].sort()).toEqual([...CORE_TOOLS].sort());
    for (const t of tools) held(t);
    const all = await catalog(true);
    expect(all.map((t) => t.name).sort()).toEqual(Object.keys(KIND).sort());
    for (const t of all) held(t);
    // Without a dataset there is none of its tools in the catalogue either; the core is all it lists.
    const bare = await catalog(false, false);
    expect(bare.filter((t) => t.name.includes('dataset'))).toEqual([]);
    expect((await listed(false, false)).length).toBe(14);
  });
});
