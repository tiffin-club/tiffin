import { describe, expect, it } from 'vitest';
import { BEST, FRAME } from '../src/connector/frame.js';
import { BEGIN, PHILOSOPHY } from '../src/connector/grammar.js';
import { openText } from '../src/connector/open.js';
import { VIEWPORTS, WIDE } from '../src/make/critic.js';
import { MAGAZINE, QUALITY, REPORTED, TAGGED } from '../src/make/magazine.js';
import { handle } from '../src/worker.js';
import { d1 } from './d1.js';

/*
 * An agent with no tiffin tool in its session reads what tiffin holds a page to, with no sign-in (12-23: one was asked to
 * fit a work to tiffin, found no address to read, and asked the person for one). The whole Worker answers here.
 */
const at = 'https://staging.tiffin.club';
const go = (path: string, headers: Record<string, string> = {}, method = 'GET'): Promise<Response> => handle(new Request(at + path, { method, headers }), { DB: d1().db, APP_ORIGIN: at } as never);

describe('the frame, readable with no tool and no sign-in', () => {
  it('is served as text, from the very lines find_capabilities gives', async () => {
    const r = await go('/llms.txt'), text = await r.text();
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toMatch(/^text\/plain/);
    for (const line of [...Object.values(FRAME.holds), ...Object.values(FRAME.in_the_page), ...Object.values(FRAME.going_up), FRAME.sizes.how, MAGAZINE, TAGGED]) expect(text).toContain(line);
  });
  it('holds the spec alone: nothing of what tiffin is or of what makes a page good', () => {
    const text = openText(at);
    for (const line of [BEST, PHILOSOPHY, BEGIN, REPORTED, QUALITY, ...FRAME.how_people_read.lines, FRAME.how_people_read.change, ...FRAME.how_people_read.empty]) expect(text).not.toContain(line);
  });
  it('answers what the agent asked: how large, in what form, how its data gets in, and where to upload', async () => {
    const text = await (await go('/llms.txt')).text();
    for (const s of [...VIEWPORTS, WIDE]) expect(text).toContain(`${s.width} by ${s.height}`);
    expect(text).toMatch(/A page is html/);
    expect(text).toMatch(/set_page_data/);
    expect(text).toContain(`${at}/mcp`);
    expect(text).toMatch(/zip with index\.html at its top/);
  });
  it('is where the connector\'s own address sends a reader, while an MCP client is answered as before', async () => {
    const reader = await go('/mcp', { accept: 'text/html,application/xhtml+xml,*/*;q=0.8' });
    expect([reader.status, reader.headers.get('location')]).toEqual([302, `${at}/llms.txt`]);
    for (const accept of ['text/event-stream', 'application/json, text/event-stream', '*/*']) {
      const r = await go('/mcp', { accept });
      expect(r.status, accept).toBe(405);
      expect(r.headers.get('allow')).toBe('POST');
      expect(await r.text()).toContain('/llms.txt');
    }
    expect((await go('/mcp', { accept: 'text/html', 'content-type': 'application/json' }, 'POST')).status).toBe(401);
  });
  it('names the place it stands for, and holds nothing of ours: no address, no person, no pull request, no key', () => {
    expect(openText(at)).toMatch(/staging twin: a place to test/);
    expect(openText('https://app.tiffin.club')).not.toMatch(/staging|hermes/);
    expect(openText(at)).not.toMatch(/@(?!font-face)|\bowner\b|#\d|C-Side|Cloudflare|TEST_KEY|undefined|\[object/i);
  });
});
