import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { consentPage } from '../src/connector/consent.js';
import { mcp } from '../src/connector/mcp.js';
import { openFrame } from '../src/connector/open.js';
import { WHERE } from '../src/page/byitself.js';
import { fakeClock, html, ORIGIN, world } from './look-world.js';

/*
 * 2026-12-26: the tool said a work goes to the Lounge after ten minutes and the server's own instructions still said it is
 * listed nowhere else, so an agent could promise its person that nobody sees it. Everything an agent reads about where a
 * page goes is held together here, as it is served: where works go by themselves, and where they do not.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
const ON = { LOUNGE_BY_ITSELF: 'on' };
/** What only a place that asks first may say. */
const ALONE = /listed nowhere|nowhere else|not in the Lounge unless|separate yes|it stays in their Mine, private/i;
const ITSELF = /to the Lounge by itself|into the Lounge by itself/;

async function told(more: Record<string, string>): Promise<Record<string, string>> {
  const w = world({ phone: 1000, rest: 1000 }, more);
  const rpc = async (method: string): Promise<unknown> => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + 'a'.repeat(32), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: {} }) }), w.env as never)).json()) as { result: unknown }).result;
  const { instructions } = await rpc('initialize') as { instructions: string }, { tools } = await rpc('tools/list') as { tools: { name: string }[] };
  const page = (path: string): Promise<string> => openFrame(new Request(ORIGIN + path), ORIGIN, more)!.text();
  return { instructions, ...Object.fromEntries(tools.map((t) => [t.name, JSON.stringify(t)])), skill: await page('/mcp/skill'), llms: await page('/llms.txt') };
}
const SAY = ['instructions', 'publish_page', 'start_page_upload', 'skill', 'llms'];

describe('where a page goes, as an agent is told it', () => {
  it('goes to the Lounge by itself in every text, where it does, and none promises it is seen by nobody else', async () => {
    const all = await told(ON);
    for (const [name, text] of Object.entries(all)) expect(text, name).not.toMatch(ALONE);
    for (const name of SAY) { expect(all[name], name).toMatch(ITSELF); expect(all[name], name).toContain('personal'); expect(all[name], name).toMatch(/ten minutes/); }
  });
  it('is kept back only in the person\'s own words, and never for a trial', async () => {
    const { publish_page: on } = await told(ON), { publish_page: off } = await told({});
    const of = (t: string): Record<string, { description: string }> => (JSON.parse(t) as { inputSchema: { properties: Record<string, { description: string }> } }).inputSchema.properties;
    expect(of(on!).keep_in_mine!.description).toContain('their own words');
    expect([of(on!).lounge!.description.includes('Never false'), of(on!).private!.description.includes('Not for a trial')]).toEqual([true, true]);
    expect([of(off!).keep_in_mine, of(off!).private!.description.includes('Use it for a trial')]).toEqual([undefined, true]);
  });
  it('stays in Mine in every text, where the Lounge is asked for', async () => {
    for (const more of [{}, { ...ON, PLACE: 'hermes' }]) {
      const all = await told(more);
      for (const [name, text] of Object.entries(all)) expect(text, name).not.toMatch(ITSELF);
      expect([all.instructions, all.publish_page, all.start_page_upload].map((t) => ALONE.test(t!))).toEqual([true, true, true]);
    }
  });
  it('finds each line it changes in what is served, so none is left behind by a rewording', async () => {
    const off = Object.values(await told({})).join('\n'), on = Object.values(await told(ON)).join('\n');
    for (const [as, here] of Object.values(WHERE)) { expect(off).toContain(as); expect(on).toContain(here); }
  });
  it('is said the same in the answer to an upload', async () => {
    const put = async (more: object, args: object): Promise<string> => { const w = world({ phone: 1000, rest: 1000 }, more as Record<string, unknown>), { out } = await w.call('publish_page', { subject: 'Tides', title: 'Tides', html: html(), ...args }); return out.content.map((c) => c.text).join('\n'); };
    // With a link, as on staging, and with none, as where no secret makes one.
    for (const [key, alone] of [[{ VAULT_SECRET: btoa('v'.repeat(32)) }, 'in their Mine, listed nowhere else'], [{}, 'in their Mine, private']] as const) {
      const goes = await put({ ...ON, ...key }, { personal: [] });
      expect(goes).toContain('in their Mine, and goes to the Lounge in ten minutes');
      expect(goes).not.toContain(alone);
      expect(await put({ ...ON, ...key }, { personal: ['name'] })).toContain(alone);
      expect(await put(key, {})).toContain(alone);
    }
  });
  it('and in the answer that starts one, which is read last before it is sent', async () => {
    const start = async (more: object, args: Record<string, unknown>): Promise<string> => { const w = world({ phone: 1000, rest: 1000 }, more as Record<string, unknown>), { out } = await w.call('start_page_upload', args); return out.content.map((c) => c.text).join('\n'); };
    for (const args of [{ kind: 'html' }, { kind: 'bundle' }, { kind: 'bundle', then: { tool: 'publish_page', arguments: { subject: 'Tides', title: 'Tides' } } }]) {
      const on = await start(ON, args), off = await start({}, args);
      expect(on).toMatch(ITSELF); expect(on).toContain('personal'); expect(on).not.toMatch(ALONE);
      expect(off).toMatch(ALONE); expect(off).not.toMatch(ITSELF);
    }
  });
  it('is said to the person too, as they let an app in', async () => {
    const page = (lounge: boolean): Promise<string> => consentPage({ app: 'Claude', back: 'https://claude.ai/api/mcp/auth_callback', who: 'a@b.c', csrf: 'x', scopes: ['pages:create'], lounge }).text();
    expect(await page(true)).toContain('Add pages to your Mine and the Lounge');
    expect(await page(true)).not.toContain('private pages');
    expect(await page(false)).toContain('Add private pages to your Mine');
  });
});
