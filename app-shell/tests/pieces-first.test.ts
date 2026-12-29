import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { DIRECTIVES } from '../src/connector/directives.js';
import { FINISHED } from '../src/connector/featured.js';
import { FRAME } from '../src/connector/frame.js';
import { PIECES, WHOLE } from '../src/connector/handover.js';
import { floorPage, stated } from './floor.js';
import { HOSTS, twinWorld } from './twin-world.js';

/*
 * tiffin-club/tiffin#1650 (2026-12-29): an html past what one call carries was told to go to the put_url from a shell. The
 * AI app asked its person about every such command, for an address with a key in it is what it is made to stop. The way that
 * stays inside the connector was there, unlisted and told last. Html and small files go in pieces, told first and listed;
 * the put_url is for a zip, for what is larger, and for an app that cannot send pieces.
 */
const textOf = (r: unknown): string => ((r as { content: { text?: string }[] }).content).map((c) => c.text ?? '').join('\n');
async function client(): Promise<{ w: Awaited<ReturnType<typeof twinWorld>>; call: (name: string, args: object) => Promise<{ bad: boolean; said: string }>; tools: { name: string; description?: string; inputSchema: { required?: string[] } }[] }> {
  const w = await twinWorld(), c = new Client({ name: 'an-ai-app', version: '1' });
  await c.connect(new StreamableHTTPClientTransport(new URL(HOSTS.staging + '/mcp'), {
    requestInit: { headers: { authorization: 'Bearer ' + 'tok-staging-p1'.padEnd(32, '0') } },
    fetch: (url, init) => w.send('staging', new URL(String(url)).pathname, init as RequestInit),
  }));
  const call = async (name: string, args: object) => { const r = await c.callTool({ name, arguments: stated(name, args) as Record<string, unknown> }); return { bad: Boolean(r.isError), said: textOf(r) }; };
  return { w, call, tools: (await c.listTools()).tools as never };
}
const at = (s: string, w: string): number => { const i = s.indexOf(w); expect(i, w).toBeGreaterThan(-1); return i; };

describe('an html, or a small file, goes up in pieces, inside the connector', () => {
  it('by a tool that is on the list, with its schema', async () => {
    const { tools } = await client();
    expect(tools.find((t) => t.name === 'append_page_chunk')?.inputSchema.required).toEqual(['upload_id', 'index', 'chunk']);
  });

  it('told first where an upload starts, the put_url after it', async () => {
    const { tools } = await client(), d = tools.find((t) => t.name === 'start_page_upload')!.description!;
    expect(d).toContain(PIECES); expect(d).toContain(WHOLE);
    expect(at(d, PIECES)).toBeLessThan(at(d, WHOLE));
    expect(d).not.toMatch(/A file in your code sandbox goes to the put_url whole/);
    expect(d.length).toBeLessThan(4096);
  });

  it.each([['html', {}], ['asset', { name: 'lake.jpg' }]])('told first in the answer for kind %s, with no command to run', async (kind, more) => {
    const { call } = await client(), { said } = await call('start_page_upload', { kind, ...more });
    expect(at(said, 'append_page_chunk')).toBeLessThan(at(said, 'put_url: '));
    expect(said).not.toMatch(/curl|<file>/);
    // Still there for what is too large for pieces, or an app without them.
    expect(said).toMatch(/put_url: https:\/\/\S+\/mcp\/upload\/up_[0-9a-z]+\?k=\S+\n/);
    expect(said).toContain(WHOLE);
  });

  it('with then, the pieces are followed by that call, made by the agent: only the put_url makes it itself', async () => {
    const { call } = await client(), { said } = await call('start_page_upload', { kind: 'html', then: { tool: 'publish_page', arguments: stated('publish_page', { subject: 'Tides', title: 'Low tide' }) } });
    expect(at(said, 'call publish_page yourself with those arguments and this upload_id')).toBeLessThan(at(said, 'put_url: '));
    expect(said).toMatch(/the put_url makes the publish_page call itself/);
  });

  it('a zip of a built app still goes whole to the put_url, with the command', async () => {
    const { call } = await client(), { said } = await call('start_page_upload', { kind: 'bundle' });
    expect(said).toContain('curl -sS --fail-with-body -T <file>');
    expect(said).not.toContain(PIECES);
  });

  it('end to end by the listed tools alone: an html of 150 KB in pieces, then published', async () => {
    const { call, tools } = await client(), html = floorPage('<main>' + '<p>A line of the night sky, in plain words. 밤하늘 한 줄.</p>'.repeat(2_200) + '</main>');
    expect(html.length).toBeGreaterThan(100_000);
    const names = tools.map((t) => t.name), used: string[] = [], go = (name: string, args: object) => { used.push(name); return call(name, args); };
    const up = (await go('start_page_upload', { kind: 'html' })).said.match(/up_[0-9a-z]+/)![0];
    for (let i = 0; i * 45_000 < html.length; i++) expect((await go('append_page_chunk', { upload_id: up, index: i, chunk: html.slice(i * 45_000, (i + 1) * 45_000) })).bad).toBe(false);
    const out = await go('publish_page', { subject: 'Night sky', title: 'Night sky', upload_id: up });
    expect([out.bad, /id: pg_[a-z0-9]+/.test(out.said)]).toEqual([false, true]);
    expect(used.filter((n) => !names.includes(n))).toEqual([]);
  });

  it('the same order is told wherever an agent reads it: the frame, the directives, a Featured account\'s own', () => {
    const large = FRAME.going_up.large;
    expect(large).toContain(PIECES); expect(at(large, PIECES)).toBeLessThan(at(large, WHOLE));
    expect(DIRECTIVES.find((d) => d.startsWith('IF html > ~64 KB'))).toMatch(/-> append_page_chunk its pieces; or publish_page without html/);
    expect(FINISHED).toMatch(/IF html > ~64 KB -> start_page_upload \(kind html\), append_page_chunk its pieces/);
  });
});
