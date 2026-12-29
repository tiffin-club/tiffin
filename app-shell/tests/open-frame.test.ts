import { describe, expect, it } from 'vitest';
import { BEST, FRAME } from '../src/connector/frame.js';
import { BEGIN, PHILOSOPHY } from '../src/connector/grammar.js';
import { DIRECTIVES } from '../src/connector/directives.js';
import { openText } from '../src/connector/open.js';
import { skillText } from '../src/connector/skill.js';
import { SOUND_DIRECTIVE, TTS_DIRECTIVE } from '../src/make/audio.js';
import { ENDING_DIRECTIVE } from '../src/make/ending.js';
import { VIEWPORTS, WIDE, WIDE_NAME } from '../src/make/critic.js';
import { MAGAZINE, QUALITY, REPORTED, TAGGED } from '../src/make/magazine.js';
import { PAGE_ALL_MAX, PAGE_ASSET_MAX, PAGE_FILES_MAX, PAGE_HTML_MAX } from '../src/page/limits.js';
import { handle } from '../src/worker.js';
import { d1 } from './d1.js';

/*
 * An agent with no tiffin tool in its session reads what tiffin holds a page to, with no sign-in (12-23: one was asked to
 * fit a work to tiffin, found no address to read, and asked the person for one). The whole Worker answers here.
 * Owner 12-27: the page is a spec an agent parses top down, not prose: IF / THEN first, then the limits and the code it
 * writes. These hold it to the numbers the gate and publish_page use and to that shape.
 */
const at = 'https://staging.tiffin.club';
const go = (path: string, headers: Record<string, string> = {}, method = 'GET'): Promise<Response> => handle(new Request(at + path, { method, headers }), { DB: d1().db, APP_ORIGIN: at } as never);

describe('the frame, readable with no tool and no sign-in', () => {
  it('is served as text, with the same screens, limits and contract as find_capabilities kind frame', async () => {
    const r = await go('/llms.txt'), text = await r.text();
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toMatch(/^text\/plain/);
    // the screens and limits are the gate's and publish_page's own numbers, never typed again
    expect(FRAME.sizes.screens).toEqual([...VIEWPORTS, { name: WIDE_NAME, ...WIDE }]);
    expect(FRAME.sizes.files).toEqual({ html_bytes: PAGE_HTML_MAX, one_file_bytes: PAGE_ASSET_MAX, all_bytes: PAGE_ALL_MAX, files: PAGE_FILES_MAX });
    for (const s of FRAME.sizes.screens) expect(text).toContain(`${s.width} by ${s.height}`);
    for (const n of ['390x844 touch', '1440x900', '10 MB', '16 MB', '30 MB', `${PAGE_FILES_MAX} files`]) expect(text).toContain(n);
    // one directive list, whole, and what the agent must bring for narration
    for (const line of DIRECTIVES) expect(text).toContain(line);
    expect(text).toContain(TTS_DIRECTIVE);
    expect(text).toContain(SOUND_DIRECTIVE);
    expect(text).toContain(ENDING_DIRECTIVE);
    expect(text).toMatch(/sound ON from the first tap/);
    expect(text).toMatch(/NO sound-on button/);
    expect(text).toMatch(/NO outro/);
    expect(text).toMatch(/seamless loop at 0 s/);
    expect(text).toMatch(/viral loop/);
    // the page's JS contract
    for (const n of ['window.__INITIAL_DATA__', 'tiffin.live(', 'window.tiffinTime(', 'tiffinhold', 'tiffinresume', 'tiffinseek', 'event.detail.t', 'tiffin.action(', 'tiffin.load()', 'tiffin.supports(']) expect(text).toContain(n);
    // the bans the owner asked to see, and the target they replace
    for (const n of ['NO fixed bars', 'NO close button', 'NO .tk-glass', 'NO desktop-only', 'NO_AUDIO_ASSET', 'NO outro', 'NO sound-on button', 'single-screen', 'bundle']) expect(text).toContain(n);
    // the tools it points to and the endpoints it reads from
    for (const n of ['preview_page', 'publish_page', 'update_page', 'set_page_data', 'find_capabilities', 'start_page_upload', 'append_page_chunk', 'get_page_source']) expect(text).toContain(n);
    for (const p of ['/mcp', '/mcp/skill', '/oauth/pair', '/oauth/token']) expect(text).toContain(at + p);
  });
  it('holds the spec alone: nothing of what tiffin is or of what makes a page good, and none of the prose it replaced', () => {
    const text = openText(at);
    for (const line of [BEST, PHILOSOPHY, BEGIN, REPORTED, QUALITY, MAGAZINE, TAGGED, ...FRAME.how_people_read.lines, FRAME.how_people_read.change, ...FRAME.how_people_read.empty]) expect(text).not.toContain(line);
    // the long paragraphs of kind frame are not copied: the spec line replaces them
    for (const line of [FRAME.sizes.how, FRAME.holds.plays, FRAME.holds.card, FRAME.holds.app, FRAME.holds.links, FRAME.in_the_page.data, FRAME.in_the_page.clock]) expect(text).not.toContain(line);
  });
  it('says how a work reads well in its viewer\'s language, with and without a tool', async () => {
    const text = await (await go('/llms.txt')).text();
    for (const t of [text, FRAME.in_the_page.read]) for (const w of ['navigator.language', '<html lang>', 'text in the page']) expect(t, w).toContain(w);
  });
  it('reads top down as a spec: IF / THEN first, then DONE, CONNECT, RUNTIME, LIMITS, TOOLS, UPLOAD, GATE, BANS, TIFFIN', () => {
    const t = openText(at);
    const heads = ['## 0. IF / THEN', '## 1. DONE', '## 2. CONNECT', '## 3. RUNTIME', '## 4. LIMITS', '## 5. TOOLS', '## 6. UPLOAD', '## 7. GATE', '## 8. BANS', '## 9. TIFFIN'];
    const where = heads.map((h) => t.indexOf(h));
    expect(where.every((i) => i >= 0)).toBe(true);
    expect([...where].sort((a, b) => a - b)).toEqual(where);
    expect(t.indexOf('IF the person says put it on tiffin')).toBeLessThan(t.indexOf('## 1. DONE'));
    // a line per fact: no paragraph, and short. The cap was 11,000 before the owner's 2026-12-27 additions: the Viral
    // Pacing & Retention Rules, Gather → Craft → Publish, the Spin-off input swap, get_model_guide and the Brand Kit line
    // (about 1,700 characters, each a line of its own), and 13,500 with the translation platform fact (12-28, one line).
    // The Privacy-First lines (12-28: init, spin-off, craft, publish) fit the same 13,500 with the repeated bans and
    // ending dropped and the directives shortened.
    expect(Math.max(...t.split('\n').map((l) => l.length))).toBeLessThan(320);
    expect(t.length).toBeLessThan(13500);
  });
  it('answers what the agent asked: how large, in what form, how its data gets in, and where to upload', async () => {
    const text = await (await go('/llms.txt')).text();
    for (const s of [...VIEWPORTS, WIDE]) expect(text).toContain(`${s.width} by ${s.height}`);
    expect(text).toMatch(/A page is html/);
    expect(text).toMatch(/set_page_data/);
    expect(text).toContain(`${at}/mcp`);
    expect(text).toMatch(/zip with index\.html at its top/);
  });
  it('says where a work goes up with no account, only where there is such a place', async () => {
    const open = 'make-staging.tiffin.club', line = `POST https://${open}/ with the whole html`;
    expect([openText(at, open).includes(line), skillText(at, open).includes(line), openText(at).includes(open), skillText(at).includes('no account')]).toEqual([true, true, false, false]);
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
