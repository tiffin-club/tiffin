import { existsSync, readFileSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { EXEMPLARS } from '../src/connector/exemplars.js';
import { askOf, previewLoad, previewOf } from '../src/page/preview.js';
import { d1 } from './d1.js';
import { sentTo } from './box.js';

/*
 * preview_page (owner 12-22): a page is seen before it goes up, by an agent with no browser of its own, through the same
 * door publishing opens it by, and nothing is kept. A browser of the agent's own comes first and is said first.
 */
const ORIGIN = 'https://staging.tiffin.club', T = 'a'.repeat(32), JPG = '/9j/AAAA';
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
type Said = { content: { type: string; text?: string; data?: string }[]; isError?: boolean };
type Sent = { page: string; files: { name: string }[]; loads: { steps: Record<string, unknown>[]; maxMs: number }[] };

async function world(fetchBox: (body: Sent, raw: string) => Promise<Response> | Response) {
  const { db, raw } = d1(), kept = new Map<string, Uint8Array>(), sent: Sent[] = [], boxes: string[] = [];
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
  const CSIDE = { fetch: async (_: string, init: RequestInit) => { const j = await sentTo(init) as unknown as Sent, b = JSON.stringify(j); sent.push(j); boxes.push(new Headers(init.headers).get('x-box')!); return fetchBox(j, b); } };
  const ASSETS = { fetch: async (r: Request) => new Response(readFileSync(new URL('../web/public' + new URL(r.url).pathname, import.meta.url)), { headers: { 'content-type': 'image/jpeg' } }) };
  const env = { DB: db, R2: r2, CSIDE, APP_ORIGIN: ORIGIN, ASSETS };
  const rpc = async (method: string, params: unknown) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), env as never)).json()) as { result: Said & { instructions?: string } }).result;
  const n = (t: string): number => (raw.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n;
  return { raw, kept, sent, boxes, rpc, n, call: (args: object) => rpc('tools/call', { name: 'preview_page', arguments: args }) };
}
/** The box as it answers: every step by what it is. */
const answers = (over: (s: Record<string, unknown>) => unknown = () => undefined) => (b: Sent): Response => {
  const steps = b.loads[0]!.steps, outputs = steps.map((s) => { const o = over(s); if (o !== undefined) return o; const e = String(s.eval ?? '');
    return s.shot ? JPG : s.touch ? [[10, 10], [80, 20]] : e.includes('tiffinseek') ? [1.5, false] : e.includes('checkVisibility') ? 'The shortest day' : e.includes('__tiffinT0') ? 7 : e.includes('__tiffinFrames') ? 4 : []; });
  return Response.json({ outs: [{ ok: true, outputs, errors: [], asked: [], seen: steps.filter((s) => s.shot).map((_, i) => ({ moved: i ? 0.25 : null, flat: false })) }] });
};
const text = (r: Said): string => r.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
const HTML = '<!doctype html><html><head><title>x</title></head><body><p>The shortest day</p></body></html>';

describe('what an agent may ask to see', () => {
  it('is seconds and fingers on the phone\'s screen, read strictly', () => {
    expect(askOf({})).toEqual({ at: [1.5, 6], touch: null });
    expect(askOf({ at: [9, 2, 2], touch: [[[195, 420]]] })).toEqual({ at: [2, 9], touch: [[[195, 420]]] });
    for (const bad of [{ at: [] }, { at: [-1] }, { at: ['1'] }, { at: [1, 2, 3, 4, 5, 6, 7] }, { touch: [[[391, 1]]] }, { touch: [[]] }, { touch: 'tap' }, { touch: [[[1, 1]], [[1, 1]], [[1, 1]], [[1, 1]], [[1, 1]]] }]) expect(askOf(bad)).toBeNull();
  });
});

describe('preview_page', () => {
  it('gives each frame under its line, and keeps nothing', async () => {
    const w = await world(answers());
    const r = await w.call({ html: HTML, data: { a: 1 }, assets: [{ name: 'img/a.txt', base64: btoa('hi') }] });
    expect(r.isError, text(r)).toBeUndefined();
    expect(r.content.filter((c) => c.type === 'image')).toHaveLength(3);
    expect(text(r)).toMatch(/Nothing was published or kept/);
    expect(text(r)).toMatch(/6 s, seen at 1.5 s: 25% of the screen changed. Words: "The shortest day"/);
    expect(text(r)).toMatch(/after a drag from 10,10 to 80,20: 25% of the screen changed/);
    expect([w.n('pages'), w.n('tracks'), w.n('looks'), w.kept.size]).toEqual([0, 0, 0, 0]);
    // As it is served: its data in it, its files beside it, inside the app's own wait.
    expect(w.sent[0]!.page).toContain('window.__INITIAL_DATA__={"a":1}');
    expect(w.sent[0]!.files.map((f) => f.name)).toEqual(['img/a.txt']);
    expect(w.sent[0]!.loads[0]!.maxMs).toBeLessThan(45_000);
    expect(w.boxes).toEqual(['preview-p1']);
  });

  it('says the one thing to fix first, and sets the page beside the work it was made against', async () => {
    const w = await world(answers((s) => (String(s.eval).includes('__tiffinDrawn') ? ['20-day average'] : undefined)));
    const none = await w.call({ html: HTML }) as Said & { structuredContent: { first: string; pictures: string[]; beside?: { page: string }; next?: string } };
    expect(none.structuredContent.first).toMatch(/^edges: the screen's edge cuts words drawn on the canvas: "20-day average"/);
    expect(text(none)).toMatch(/^Fix this first: edges: /);
    // With no work in the Lounge to stand beside, nothing is said of one.
    expect(none.structuredContent).not.toHaveProperty('beside');
    for (const [i, e] of EXEMPLARS.slice(0, 5).entries()) {
      w.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, 'p1', ?, 'x', 1, 1)").run('tr_' + i, 'k' + i);
      w.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, origin, made_at, updated_at, lounge_at, place, feat) VALUES (?, ?, 'p1', ?, '#123456', 'person', 1, 1, ?, '', '{}')").run(e.page, 'tr_' + i, 'Work ' + i, 1000 + i);
    }
    const near = await w.call({ html: HTML.replace('<title>x', '<title>거래량은 터졌는데 가격은 그대로') }) as typeof none, against = await w.call({ html: HTML, against: EXEMPLARS[2]!.page }) as typeof none;
    expect(near.structuredContent.beside!.page).toBe('pg_2r446i5p5012043k1n');
    expect(against.structuredContent.beside!.page).toBe(EXEMPLARS[2]!.page);
    expect(against.content.filter((c) => c.type === 'image')).toHaveLength(4);
    // Said beside the pictures too, in their order, for an app that hands its model no text.
    expect(against.structuredContent.pictures).toHaveLength(4);
    expect(against.structuredContent.pictures.at(-1)).toMatch(/^not yours: Work 2/);
    expect(against.structuredContent.next).toMatch(/^Fix the first thing.*which would a person keep/);
  });

  it('plays the page in its own typefaces, from where they come from, and waits for them', async () => {
    const w = await world(answers()), google = 'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&display=swap', asked: string[] = [];
    vi.stubGlobal('fetch', async (u: string) => { asked.push(String(u)); return String(u).includes('css2') ? new Response(String(u).includes('Nowhere') ? '' : '@font-face{font-family:x;src:url(https://fonts.gstatic.com/s/x/v1/a.woff2) format("woff2")}', { headers: { 'content-type': 'text/css' } }) : new Response('font'); });
    try {
      await w.call({ html: HTML.replace('</head>', `<link rel="stylesheet" href="${google.replace('&', '&amp;')}"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nowhere"><style>h1{font-family:"Gowun Batang"}p{font-family:"Bebas Neue",Pretendard,sans-serif}</style></head>`) });
    } finally { vi.unstubAllGlobals(); }
    const page = w.sent[0]!.page;
    expect(page).toContain(google.replace('&', '&amp;'));
    expect(page).toContain('css2?family=Bebas+Neue');
    expect(page).toMatch(/cdn\.jsdelivr\.net\/gh\/orioncactus\/pretendard@v1\.3\.9/);
    // tiffin's own copies are nowhere the box can reach, and what Google did not give stays out.
    expect(page).not.toMatch(/\/assets\/fonts\/|Nowhere/);
    expect(JSON.stringify(w.sent[0]!.loads[0]!.steps[0])).toContain('document.fonts.ready');
    expect(asked.length).toBeGreaterThan(0);
  });

  it('leaves the upload held, so the same upload_id is published after', async () => {
    const w = await world(answers());
    const start = await w.rpc('tools/call', { name: 'start_page_upload', arguments: { kind: 'html' } });
    const id = text(start).match(/up_[0-9a-z]+/)![0];
    await w.rpc('tools/call', { name: 'append_page_chunk', arguments: { upload_id: id, index: 0, chunk: HTML } });
    const before = [...w.kept.keys()];
    expect((await w.call({ upload_id: id })).isError).toBeUndefined();
    expect([...w.kept.keys()]).toEqual(before);
  });

  it('says what publishing would send it back for: what it threw', async () => {
    const w = await world(answers((s) => (String(s.eval) === '(window.__tiffinErrs||[])' ? [['x is not defined', '']] : undefined)));
    expect(text(await w.call({ html: HTML }))).toMatch(/publish_page would send it back: .*x is not defined/);
  });

  it('tells a page that stood still by the seconds it was seen at, and that publishing sends it back once', async () => {
    const still = (b: Sent): Response => { const steps = b.loads[0]!.steps;
      return Response.json({ outs: [{ ok: true, outputs: steps.map((s) => { const e = String(s.eval ?? ''); return s.shot ? JPG : s.touch ? false : e.includes('tiffinseek') ? [2, false] : e.includes('checkVisibility') ? 'x' : []; }), seen: steps.filter((s) => s.shot).map((_, i) => ({ moved: i ? 0 : null, flat: false })) }] }); };
    const poster = text(await (await world(still)).call({ html: HTML, at: [2, 4] }));
    expect(poster).toMatch(/sends a new page back once for this[^\n]*keep_as_is: on the phone it stood still/);
    expect(poster).not.toMatch(/Nothing here that publish_page/);
    const drawn = text(await (await world(still)).call({ html: HTML.replace('<p>', '<canvas></canvas><p>'), at: [2, 4] }));
    expect(drawn).toMatch(/Nothing here that publish_page/);
    for (const said of [poster, drawn]) { expect(said).toMatch(/: 0% of the screen changed/); expect(said).not.toMatch(/6 s|make it a motion piece/); }
  });

  it('wakes no box for a page whose text alone is refused', async () => {
    const w = await world(answers());
    const r = await w.call({ html: HTML.replace('</body>', '<script>let = ;</script></body>') });
    expect(r.isError).toBe(true);
    expect(text(r)).toMatch(/Not played: publish_page would send this page back/);
    expect(w.sent).toHaveLength(0);
  });

  it('never tells a page unseen as fine: a box that is down', async () => {
    const down = await (await world(() => new Response('no', { status: 503 }))).call({ html: HTML });
    expect([down.isError, text(down)]).toEqual([true, expect.stringMatching(/was not seen.*says nothing about the page.*Playwright/s)]);
  });

  it('cut short, says so and does not pass what it never measured; an older box\'s finger is no finger', () => {
    const ask = askOf({ at: [1] })!, { names } = previewLoad(ask);
    const v = previewOf(HTML, [], ask, names, { ok: true, cut: true, outputs: names.map((n) => (n === 'atshot0' ? JPG : null)), errors: [], seen: null })!;
    expect(v).toMatchObject({ cut: true, measured: false, untouchable: false });
    expect(v.frames.filter((f) => f.touch)).toEqual([]);
  });

  it('is told after the agent\'s own browser, and only where C-Side is bound', async () => {
    const w = await world(answers());
    const said = (await w.rpc('initialize', {})).instructions!;
    expect(said.indexOf('play the page there yourself')).toBeGreaterThan(-1);
    expect(said.indexOf('play the page there yourself')).toBeLessThan(said.indexOf('preview_page'));
    const tools = (await w.rpc('tools/list', {}) as unknown as { tools: { name: string; description: string }[] }).tools;
    expect(tools.find((t) => t.name === 'preview_page')!.description).toMatch(/browser of its own \(Playwright\), play the page there first/);
  });
});

const chrome = [process.env.CHROMIUM_PATH, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find((p) => p && existsSync(p));
const runnable = chrome && existsSync(new URL('../../cside/box/node_modules/playwright-core', import.meta.url));
describe.skipIf(!runnable)('preview_page on the real box', () => {
  const port = 41000 + Math.floor(Math.random() * 9000);
  let cside: ChildProcess;
  beforeAll(async () => {
    cside = spawn(process.execPath, [fileURLToPath(new URL('../../cside/box/server.mjs', import.meta.url))], { env: { ...process.env, PORT: String(port), CHROMIUM_PATH: chrome }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }
  });
  afterAll(() => { cside.kill(); });
  const box = (_: Sent, raw: string) => fetch(`http://127.0.0.1:${port}/load`, { method: 'POST', body: raw });
  const page = (script: string) => `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>body{margin:0;height:100dvh;overflow:hidden;background:#fff}#b{position:absolute;inset:0;touch-action:none}h1{font-size:60px}</style></head><body><div id="b"><h1 id="w">start</h1></div><script>${script}</script></body></html>`;

  it('words on a canvas cut by the edge, and a link that cannot be tapped, are found; whole ones and passing ones are not', async () => {
    const drawn = (x: string, dead: boolean) => page(`const a=document.createElement('a');a.href='https://example.org/';a.textContent='Source';a.style.cssText='position:absolute;left:20px;top:300px;z-index:2;${dead ? 'pointer-events:none' : ''}';document.body.append(a);
      const c=document.createElement('canvas');c.width=innerWidth*2;c.height=innerHeight*2;c.style.cssText='position:absolute;inset:0;width:100%;height:100%';document.getElementById('b').append(c);const g=c.getContext('2d');g.setTransform(2,0,0,2,0,0);g.font='16px sans-serif';let n=0;(function f(){n++;g.clearRect(0,0,innerWidth,innerHeight);g.fillText('Twenty day average',${x},200);requestAnimationFrame(f)})()`);
    const seen = async (html: string) => { const r = await (await world((_, raw) => box(_, raw))).call({ html, at: [1], touch: [] }) as Said & { structuredContent: { quality: { checks: { name: string; ok: boolean; says: string }[] } } }; return Object.fromEntries(r.structuredContent.quality.checks.map((c) => [c.name, c])); };
    const bad = await seen(drawn('-30', true)), good = await seen(drawn('30', false)), passing = await seen(drawn('-30-n%60', false));
    expect(bad.edges!.says).toContain('"Twenty day average"'); expect(bad.leads_on!.says).toMatch(/cannot be tapped \("Source"\)/);
    expect([good.edges!.ok, good.leads_on!.ok, passing.edges!.ok]).toEqual([true, true, true]);
  }, 60_000);

  it('a page with its own clock is seen at 600 s at once; a real finger draws', async () => {
    const w = await world(box), t0 = Date.now();
    const r = await w.call({ html: page("addEventListener('tiffinseek',function(e){w.textContent='at '+e.detail.t});b.addEventListener('pointermove',function(e){if(e.isTrusted)b.style.background='#036'})"), at: [2, 600] });
    expect(text(r)).toMatch(/600 s, by the page's own clock.*Words: "at 600"/);
    expect(text(r)).toMatch(/after a drag from .*: (9\d(\.\d)?|100)% of the screen changed/);
    expect(Date.now() - t0).toBeLessThan(20_000);
  }, 40_000);

  it('a page with none is played for real to its second', async () => {
    const r = await (await world(box)).call({ html: page("setTimeout(function(){w.textContent='late'},2000)"), at: [0.5, 3], touch: [] });
    expect(text(r)).toMatch(/0.5 s.*Words: "start"[\s\S]*3 s.*Words: "late"/);
  }, 40_000);
});
