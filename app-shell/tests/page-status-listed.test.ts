import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { CORE_TOOLS } from '../src/connector/mcp/list.js';
import { HOSTS, twinWorld, type At } from './twin-world.js';

/*
 * page_status is on tools/list (2026-12-29). Every answer to an upload tells the agent to ask it how the check went, and an app
 * that calls only what its list names could not. Held with the official MCP client, the way an AI app reaches the connector:
 * it lists, it finds the tool with its schema, and it calls it by what the list gave.
 */
const textOf = (r: unknown): string => ((r as { content: { text?: string }[] }).content).map((c) => c.text ?? '').join('\n');

async function client(w: Awaited<ReturnType<typeof twinWorld>>, at: At, person = 'p1'): Promise<Client> {
  const c = new Client({ name: 'an-ai-app', version: '1' });
  await c.connect(new StreamableHTTPClientTransport(new URL(HOSTS[at] + '/mcp'), {
    requestInit: { headers: { authorization: 'Bearer ' + `tok-${at}-${person}`.padEnd(32, '0') } },
    fetch: (url, init) => w.send(at, new URL(String(url)).pathname, init as RequestInit),
  }));
  return c;
}

describe('page_status, to an app that calls only what its list names', () => {
  it.each(['staging', 'hermes'] as const)('is on the list on %s, with its schema, and answers for a page of theirs', async (at) => {
    const w = await twinWorld(), made = await w.page(at, 'Tides', 'Low tide'), c = await client(w, at);
    const { tools } = await c.listTools(), it = tools.find((t) => t.name === 'page_status');
    expect(it?.inputSchema.required).toEqual(['id']);
    expect(Object.keys(it?.inputSchema.properties ?? {})).toEqual(['id', 'appeal']);
    const r = await c.callTool({ name: 'page_status', arguments: { id: made.id } });
    expect([r.isError ?? false, textOf(r)]).toEqual([false, expect.stringContaining(`${made.id} is up.`)]);
    await c.close();
  });

  it('says nothing of a page that is somebody else\'s', async () => {
    const w = await twinWorld(), made = await w.page('staging', 'Tides', 'Low tide'), c = await client(w, 'staging', 'p2');
    const r = await c.callTool({ name: 'page_status', arguments: { id: made.id } });
    expect([r.isError, textOf(r).includes('is up')]).toEqual([true, false]);
    await c.close();
  });

  it('is counted once: listed, and no longer among what is on demand', async () => {
    const w = await twinWorld(), cat = JSON.parse((await w.tool('staging', 'find_capabilities', { kind: 'tools' })).text) as { listed: string[]; on_demand: { name: string }[] };
    expect([cat.listed.includes('page_status'), cat.on_demand.some((t) => t.name === 'page_status')]).toEqual([true, false]);
    expect(CORE_TOOLS.length).toBeLessThanOrEqual(15);
  });
});

describe('the room it takes on the list', () => {
  it('comes from the brand kit said once: publish_page carries its shape, update_page points to it and is judged the same', async () => {
    const w = await twinWorld(), made = await w.page('staging', 'Tides', 'Low tide'), c = await client(w, 'staging');
    const { tools } = await c.listTools(), kit = (n: string) => (tools.find((t) => t.name === n)!.inputSchema.properties as Record<string, { properties?: object; description?: string }>).brand_kit!;
    expect([Boolean(kit('publish_page').properties), Boolean(kit('update_page').properties), kit('update_page').description]).toEqual([true, false, expect.stringContaining('publish_page')]);
    const r = await c.callTool({ name: 'update_page', arguments: { id: made.id, brand_kit: { brand_kit_id: 'no' } } });
    expect([r.isError, textOf(r)]).toEqual([true, expect.stringContaining('brand_kit is not valid')]);
    await c.close();
  });
});
