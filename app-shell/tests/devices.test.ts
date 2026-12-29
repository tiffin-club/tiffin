import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { PHONE, VIEWPORTS, WIDE_NAME, type Look } from '../src/make/critic.js';
import { devicesOf, devicesSaid, type Devices } from '../src/make/devices.js';
import { d1 } from './d1.js';
import { floorPage, SAID } from './floor.js';
import { rememberPreview } from '../src/page/previewed.js';

/*
 * Where a page has problems, by phone, tablet and web, said to the agent that sent it (owner 12-19: which screen is wrong is
 * the connector's floor duty; advice goes to the uploader alone). Read from the look the gate already played; it decides
 * nothing about keeping.
 */
const look = (o: Partial<Look> = {}): Look => ({ frameMs: 4, errors: [], defects: [], wide: { span: 0.9, from: 40, to: 1400 }, ...o });
const IPAD = `${VIEWPORTS[4].name} front`, PHONE_AT = `${VIEWPORTS[0].name} front`;
const OVER = { kind: 'H_OVERFLOW', selector: 'h1.title "Tide pools"', px: 'the page scrolls 310 px sideways', css: 'font-size: 150px; white-space: nowrap' };

describe('devicesOf', () => {
  it('names the screen kind each problem is on, with where, what was measured, the page\'s css and how to fix it', () => {
    const d = devicesOf(look({ defects: [{ ...OVER, at: IPAD }], wide: { span: 0.3, from: 0, to: 430 } }));
    expect(d.phone).toEqual({ verdict: 'ok', screens: [VIEWPORTS[0].name, VIEWPORTS[1].name], fixes: [] });
    expect(d.tablet.verdict).toBe('fix');
    expect(d.tablet.fixes).toEqual([expect.objectContaining({ code: 'H_OVERFLOW', screen: VIEWPORTS[4].name, face: 'front', where: OVER.selector, measured: OVER.px, css: OVER.css, axis: 'framing', refuses: false })]);
    expect(d.tablet.fixes[0]!.fix).toMatch(/media query/);
    expect(d.web.fixes.map((f) => f.code)).toEqual(['WIDE_COLUMN']);
    expect(d.axes).toMatchObject({ framing: 'fix', craft: 'ok', motion: 'ok', point: 'unchecked' });
  });

  it('a defect seen on two screens is one fix on each, and what refuses comes first', () => {
    const d = devicesOf(look({ defects: [{ ...OVER, at: `${PHONE_AT}, ${IPAD}` }, { kind: 'IMG_BROKEN', selector: 'img.hero', px: 'naturalWidth 0', css: '', at: PHONE_AT }] }));
    expect(d.phone.fixes.map((f) => [f.code, f.refuses])).toEqual([['IMG_BROKEN', true], ['H_OVERFLOW', false]]);
    expect(d.tablet.fixes.map((f) => f.code)).toEqual(['H_OVERFLOW']);
  });

  it('refuses only what keeping refuses: never on the web, and never a soft canvas', () => {
    const blank = { kind: 'CANVAS_BLANK', selector: 'canvas#c', px: 'nothing was drawn', css: '' }, soft = { kind: 'CANVAS_SCALE', selector: 'canvas#c', px: 'main canvas: 300×150 of buffer', css: '' };
    const d = devicesOf(look({ defects: [{ ...blank, at: IPAD }, { ...soft, at: PHONE_AT }], web: [{ ...blank, at: `${WIDE_NAME} front` }] }));
    expect(d.tablet.fixes.map((f) => [f.code, f.refuses])).toEqual([['CANVAS_BLANK', true]]);
    expect(d.phone.fixes.map((f) => [f.code, f.refuses])).toEqual([['CANVAS_SCALE', false]]);
    expect(d.web.fixes.map((f) => [f.code, f.refuses])).toEqual([['CANVAS_BLANK', false]]);
  });

  it('the wide screen\'s own layout is the web\'s, and never a phone\'s or a tablet\'s', () => {
    const d = devicesOf(look({ web: [{ ...OVER, at: `${WIDE_NAME} front` }] }));
    expect(d.web.fixes.map((f) => [f.code, f.screen])).toEqual([['H_OVERFLOW', WIDE_NAME]]);
    expect(d.phone.verdict).toBe('ok');
    expect(d.tablet.verdict).toBe('ok');
  });

  it('what was not played is unchecked, never ok: only the phone played, the smoke, or no look', () => {
    expect(devicesOf(look({ screens: 1 }))).toMatchObject({ phone: { verdict: 'ok' }, tablet: { verdict: 'unchecked', screens: [] }, web: { verdict: 'unchecked' } });
    expect(devicesOf(look({ smoke: true }))).toMatchObject({ phone: { verdict: 'unchecked' }, tablet: { verdict: 'unchecked' } });
    const none = devicesOf(null);
    expect([none.phone.verdict, none.tablet.verdict, none.web.verdict, ...Object.values(none.axes)]).toEqual(Array(8).fill('unchecked'));
  });

  it('the phone\'s own measures: what it threw refuses; a still front and a dead drag are advice', () => {
    const d = devicesOf(look({ errors: ['TypeError: x is null (line 4)'], still: true, dead: true }));
    expect(d.phone.fixes.map((f) => [f.code, f.axis, f.refuses])).toEqual([['THROWS', 'craft', true], ['STILL', 'motion', false], ['DEAD_TOUCH', 'alive', false]]);
  });

  it('is said in lines too, for an app that reads only the text', () => {
    const said = devicesSaid(devicesOf(look({ defects: [{ ...OVER, at: IPAD }] })));
    expect(said).toMatch(/^By screen \(also in structuredContent\.devices\): phone ok, tablet fix \(1\), web ok\./);
    expect(said).toContain(`- tablet, ${VIEWPORTS[4].name} front: H_OVERFLOW at ${OVER.selector}`);
  });
});

const ORIGIN = 'https://staging.tiffin.club', T = 'a'.repeat(32), SHOT = '/9j/' + 'A'.repeat(40);
const sha = (t: string): string => createHash('sha256').update(t).digest('hex');

/** C-Side as the look reads it: the phone plays clean; the iPad scrolls sideways; the wide screen shows a column. */
function eyes(): Fetcher {
  const phone = { ok: true, outputs: PHONE.names.map((n) => ({ p1: SHOT, p2: SHOT + 'M', p3: SHOT + 'B', p4: SHOT + 'C', frames: 5, front: [] } as Record<string, unknown>)[n] ?? null), errors: [] };
  return { fetch: async (_u: string, init: { body: string }) => {
    const loads = (JSON.parse(init.body) as { loads: { viewport: { width: number } }[] }).loads;
    if (loads[0]!.viewport.width === 390) return Response.json({ outs: [phone, ...loads.slice(1).map(() => ({ ok: false }))] });
    return Response.json({ outs: loads.map((l) => l.viewport.width === 1440 ? { ok: true, outputs: [null, { span: 0.3, from: 0, to: 430 }, []] }
      : { ok: true, outputs: [null, l.viewport.width === 820 ? [OVER] : [], null, []] }) });
  } } as unknown as Fetcher;
}

describe('publish_page tells its agent, and only it, where the page has problems on each screen', () => {
  it('in structuredContent.devices and in its text, with the link', async () => {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'p1@x', 'p1', '', 0)").run();
    raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(sha(T), Date.now() + 3_600_000);
    const R2 = { put: async () => ({}), get: async () => null, head: async () => null, delete: async () => undefined, list: async () => ({ objects: [], truncated: false }) } as unknown as R2Bucket;
    const env = { DB: db, R2, APP_ORIGIN: ORIGIN, CSIDE: eyes() };
    const html = floorPage('<img src="https://cdn.jsdelivr.net/x.jpg" alt="">');
    await rememberPreview(db, 'p1', { html });
    const res = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'publish_page', arguments: { ...SAID, subject: 'Tides', title: 'Tide pools', html } } }) }), env as never);
    const r = ((await res.json()) as { result: { isError?: boolean; structuredContent: { page: string; link: string; kept: boolean; devices: Devices }; content: { text?: string }[] } }).result;
    expect(r.isError).toBeFalsy();
    expect(r.structuredContent).toMatchObject({ page: expect.stringMatching(/^pg_/), kept: true, link: expect.stringContaining(ORIGIN) });
    expect(r.structuredContent.devices.phone.verdict).toBe('ok');
    expect(r.structuredContent.devices.tablet.fixes.map((f) => [f.code, f.screen])).toEqual([['H_OVERFLOW', VIEWPORTS[4].name]]);
    expect(r.structuredContent.devices.web.fixes.map((f) => f.code)).toEqual(['WIDE_COLUMN']);
    expect(r.content[0]!.text).toMatch(/By screen \(also in structuredContent\.devices\): phone ok, tablet fix \(1\), web fix \(1\)\./);
  });
});

describe('a page kept without being played', () => {
  it('tells its agent every screen is unchecked, never ok', async () => {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'p1@x', 'p1', '', 0)").run();
    raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(sha(T), Date.now() + 3_600_000);
    const R2 = { put: async () => ({}), get: async () => null, head: async () => null, delete: async () => undefined, list: async () => ({ objects: [], truncated: false }) } as unknown as R2Bucket;
    await rememberPreview(db, 'p1', { html: floorPage('<p>x</p>') });
    const res = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'publish_page', arguments: { ...SAID, subject: 'Tides', title: 'Unplayed', html: floorPage('<p>x</p>') } } }) }), { DB: db, R2, APP_ORIGIN: ORIGIN, CSIDE: { fetch: async () => new Response('', { status: 504 }) } } as never);
    const r = ((await res.json()) as { result: { structuredContent: { devices: Devices }; content: { text?: string }[] } }).result;
    expect([r.structuredContent.devices.phone.verdict, r.structuredContent.devices.tablet.verdict, r.structuredContent.devices.web.verdict]).toEqual(['unchecked', 'unchecked', 'unchecked']);
    expect(r.content[0]!.text).toMatch(/phone unchecked, tablet unchecked, web unchecked/);
    // Advice is for the next page: an agent that only hands a finished work over leaves it as it was made (Overengineered, 12-22).
    expect(r.content[0]!.text).toMatch(/Kept\. What tiffin found, for the next page you make; a finished work handed over stays as it was made/);
  });
});

describe('preview_page plays one screen of each kind beside the phone', () => {
  it('a tablet held upright and the wide screen, each measured for its layout', async () => {
    const { deviceLoads, TABLET } = await import('../src/page/preview.js');
    const loads = deviceLoads() as { viewport: { width: number; height: number }; steps: { eval?: string; shot?: unknown }[] }[];
    expect(loads.map((l) => [l.viewport.width, l.viewport.height])).toEqual([[TABLET.width, TABLET.height], [1440, 900]]);
    expect(TABLET.name).toBe('iPad upright');
    const measured = (steps: { eval?: string }[]): number => steps.findIndex((s) => s.eval?.startsWith('(async function(face)'));
    expect(loads.map((l) => measured(l.steps))).toEqual([1, 2]);
    // The web's picture is taken last: a page whose time runs out in it has been measured.
    expect(loads.map((l) => l.steps.findIndex((s) => 'shot' in s))).toEqual([-1, 3]);
  });
});
