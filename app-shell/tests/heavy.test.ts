import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { kindOf, pages } from '../src/page/bundle.js';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';
import { d1 } from './d1.js';

/*
 * Heavy interactive pages (QA #514 item 6): a page that plays like a film and answers the finger at once, with 3D, canvas,
 * WebGL and large files. Measured on staging 3b688a5: a 2.6 MB scene was refused (BAD_HTML, over 2 MB); its 7.5 MB model
 * was refused (BAD_ASSET: no .glb); had it gone in, its loader could not fetch it (connect-src blob: data:); a video
 * asset was served whole with no ranges, which Safari needs to play; and a scene that keeps its own time with no back
 * was made to say it had one, so the app offered Turn over and sent it to its end.
 */
const ORIGIN = 'https://staging.tiffin.club';
const MB = 1024 * 1024;

function bucket() {
  const kept = new Map<string, { bytes: Uint8Array; type: string }>();
  const r2 = {
    put: async (k: string, v: unknown, o?: { httpMetadata?: { contentType?: string } }) => {
      const bytes = typeof v === 'string' ? new TextEncoder().encode(v) : v instanceof Uint8Array ? v : v instanceof ReadableStream ? new Uint8Array(await new Response(v).arrayBuffer()) : new Uint8Array(v as ArrayBuffer);
      kept.set(k, { bytes, type: o?.httpMetadata?.contentType ?? '' }); return {};
    },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.bytes.length } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.entries()].filter(([k]) => k.startsWith(o.prefix)).map(([key, v]) => ({ key, size: v.bytes.length })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
    get: async (k: string, opt?: { range?: Headers }) => {
      const o = kept.get(k);
      if (!o) return null;
      const m = /bytes=(\d+)-(\d*)/.exec(opt?.range?.get('range') ?? '');
      const offset = m ? Number(m[1]) : 0, end = m && m[2] ? Number(m[2]) + 1 : o.bytes.length;
      const part = o.bytes.slice(offset, end);
      return { size: o.bytes.length, httpEtag: '"e"', ...(m ? { range: { offset, length: part.length } } : {}), body: new Blob([part]).stream(), text: async () => new TextDecoder().decode(part), httpMetadata: { contentType: o.type } };
    },
  };
  return { r2: r2 as unknown as R2Bucket, kept };
}

async function world() {
  const shared = d1(), { r2, kept } = bucket();
  const env = { DB: shared.db, R2: r2, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
  const jar = new Map<string, string>();
  const go = async (path: string, init: { method?: string; body?: BodyInit; json?: unknown; headers?: Record<string, string> } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...init.headers });
    if (init.method && init.method !== 'GET') headers.set('x-tiffin', '1');
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.json !== undefined ? { body: JSON.stringify(init.json) } : init.body !== undefined ? { body: init.body } : {}) });
    const r = (await account(req, env as never)) ?? (await pages(req, env, async () => new Response('no', { status: 404 })))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me'); await go('/auth/test', { method: 'POST' }); await go('/api/age', { method: 'POST', json: { year: 1990 } }); await go('/api/join', { method: 'POST', json: {} });
  return { go, kept };
}

const scene = (bytes: number): string => `<!doctype html><html><head><title>Knot</title></head><body><canvas></canvas><script>window.FIELD="${'7'.repeat(bytes)}";</script></body></html>`;
const b64 = (n: number): string => Buffer.alloc(n, 1).toString('base64');

describe('a heavy interactive page goes in whole', () => {
  it('takes a single scene of several megabytes', async () => {
    const w = await world();
    const r = await w.go('/api/pages', { method: 'POST', json: { subject: 'Knot', title: 'Knot field', html: scene(5 * MB) } });
    expect(r.status).toBe(200);
  });
  it('takes 3D models, their buffers and textures, and wasm as the page\'s own files', () => {
    expect(kindOf('knot.glb')).toBe('model/gltf-binary');
    expect(kindOf('knot.gltf')).toBe('model/gltf+json');
    expect(kindOf('knot.bin')).toBe('application/octet-stream');
    expect(kindOf('basis.ktx2')).toBe('image/ktx2');
    expect(kindOf('draco.wasm')).toBe('application/wasm');
    expect(kindOf('room.hdr')).toBe('image/vnd.radiance');
    // A scene captured as Gaussian splats (owner 12-22): data a renderer reads, never run.
    for (const f of ['room.ply', 'room.spz', 'room.splat']) expect(kindOf(f), f).toBe('application/octet-stream');
    // A built app's scripts and styles are its own files (served sandboxed by themselves); an html never is.
    expect(kindOf('x.js')).toBe('text/javascript');
    expect(kindOf('x.svg')).toBe('image/svg+xml');
    expect(kindOf('x.html')).toBeNull();
  });
  it('a model of 12 MB goes in with the page', async () => {
    const w = await world();
    const r = await w.go('/api/pages', { method: 'POST', json: { subject: 'Knot', title: 'Knot field', html: scene(10), assets: [{ name: 'knot.glb', base64: b64(12 * MB) }] } });
    expect(r.status).toBe(200);
  });
  it('a larger file goes up on its own, streamed by its owner, and no one else may add to the page', async () => {
    const w = await world();
    const m = (await (await w.go('/api/pages', { method: 'POST', json: { subject: 'Knot', title: 'Knot field', html: scene(10) } })).json()) as { id: string };
    const big = new Uint8Array(40 * MB);
    const r = await w.go(`/api/pages/${m.id}/assets/city.glb`, { method: 'PUT', body: big, headers: { 'content-length': String(big.length) } });
    expect(r.status).toBe(200);
    expect(w.kept.get(`pages/${m.id}/assets/city.glb`)?.bytes.length).toBe(40 * MB);
    expect(w.kept.get(`pages/${m.id}/assets/city.glb`)?.type).toBe('model/gltf-binary');
    expect((await w.go(`/api/pages/${m.id}/assets/x.html`, { method: 'PUT', body: 'x', headers: { 'content-length': '1' } })).status).toBe(400);
    const other = await world();
    expect((await other.go(`/api/pages/${m.id}/assets/b.glb`, { method: 'PUT', body: 'x', headers: { 'content-length': '1' } })).status).toBe(404);
  });
});

describe('a heavy page plays as it is served', () => {
  it('may fetch its own files (a model loader), and nothing else', async () => {
    const w = await world();
    const m = (await (await w.go('/api/pages', { method: 'POST', json: { subject: 'Knot', title: 'Knot field', html: scene(10), assets: [{ name: 'knot.glb', base64: b64(64) }] } })).json()) as { id: string };
    const csp = (await w.go(`/play/${m.id}`)).headers.get('content-security-policy')!;
    expect(csp).toMatch(new RegExp(`connect-src blob: data: ${ORIGIN}/play/${m.id}/(;|$)`));
    expect(csp).toMatch(new RegExp(`media-src data: blob: ${ORIGIN}/play/${m.id}/(;|$)`));
  });
  it('serves a file in ranges, as a video on a phone asks for it', async () => {
    const w = await world();
    const m = (await (await w.go('/api/pages', { method: 'POST', json: { subject: 'Clip', title: 'Clip', html: scene(10), assets: [{ name: 'clip.mp4', base64: b64(1000) }] } })).json()) as { id: string };
    const whole = await w.go(`/play/${m.id}/assets/clip.mp4`);
    expect(whole.status).toBe(200);
    expect(whole.headers.get('accept-ranges')).toBe('bytes');
    const part = await w.go(`/play/${m.id}/assets/clip.mp4`, { headers: { range: 'bytes=0-1' } });
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe('bytes 0-1/1000');
    expect((await part.arrayBuffer()).byteLength).toBe(2);
  });
  it('serves a file by its bare name too, as a page made beside its files names it (an Explore work: video: \'loop.mp4\')', async () => {
    const w = await world();
    const m = (await (await w.go('/api/pages', { method: 'POST', json: { subject: 'Clip', title: 'Bare', html: scene(10), assets: [{ name: 'loop.mp4', base64: b64(1000) }] } })).json()) as { id: string };
    // The page plays under <base href="/play/<id>/">, so a bare loop.mp4 asks for /play/<id>/loop.mp4.
    const bare = await w.go(`/play/${m.id}/loop.mp4`);
    expect(bare.status).toBe(200);
    expect((await bare.arrayBuffer()).byteLength).toBe(1000);
    expect((await w.go(`/play/${m.id}/loop.mp4`, { headers: { range: 'bytes=0-1' } })).status).toBe(206);
    expect((await w.go(`/play/${m.id}/nothing.mp4`)).status).toBe(404);
    expect((await w.go(`/play/${m.id}/index.html`)).status).toBe(404);
  });
});

describe('a page\'s own files at folder paths, as a built web app names them (probe 12-21: sub/data.json, img/pic.jpg gave 404)', () => {
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64');
  const publish = (w: Awaited<ReturnType<typeof world>>, assets: unknown[], more: Record<string, unknown> = {}) =>
    w.go('/api/pages', { method: 'POST', json: { subject: 'Built', title: 'Folders', html: scene(10), assets, ...more } });

  it('keeps each file under the page at its own path, and serves it there, by assets/ too', async () => {
    const w = await world();
    const r = await publish(w, [{ name: 'img/pic.jpg', base64: jpg }, { name: 'sub/data.json', base64: btoa('{"ok":"folder"}') }, { name: 'models/a/b.glb', base64: b64(64) }], { cover: 'img/pic.jpg' });
    expect(r.status).toBe(200);
    const m = (await r.json()) as { id: string; cover: string };
    expect(w.kept.has(`pages/${m.id}/assets/img/pic.jpg`)).toBe(true);
    expect(m.cover).toBe(`${ORIGIN}/play/${m.id}/assets/img/pic.jpg`);
    const pic = await w.go(`/play/${m.id}/img/pic.jpg`);
    expect(pic.status).toBe(200);
    expect(pic.headers.get('content-type')).toBe('image/jpeg');
    const data = await w.go(`/play/${m.id}/sub/data.json`);
    expect(data.headers.get('content-type')).toBe('application/json');
    expect(await data.json()).toEqual({ ok: 'folder' });
    expect((await w.go(`/play/${m.id}/assets/sub/data.json`)).status).toBe(200);
    expect((await w.go(`/play/${m.id}/models/a/b.glb`)).headers.get('content-type')).toBe('model/gltf-binary');
    expect((await w.go(`/play/${m.id}/img/nothing.jpg`)).status).toBe(404);
  });

  it('takes a build\'s assets/ folder as the page\'s own: assets/index.js plays at /play/<id>/assets/index.js', async () => {
    const w = await world();
    const m = (await (await publish(w, [{ name: 'assets/index-a1.js', base64: btoa('import "./chunk-b2.js"') }, { name: 'assets/chunk-b2.js', base64: btoa('1') }, { name: 'assets/img/x.png', base64: b64(8) }])).json()) as { id: string };
    expect((await w.go(`/play/${m.id}/assets/index-a1.js`)).status).toBe(200);
    expect((await w.go(`/play/${m.id}/assets/chunk-b2.js`)).status).toBe(200);
    expect((await w.go(`/play/${m.id}/assets/img/x.png`)).status).toBe(200);
    // The same file sent twice, once with assets/ and once without, is one name sent twice.
    expect((await publish(w, [{ name: 'assets/x.js', base64: btoa('1') }, { name: 'x.js', base64: btoa('1') }])).status).toBe(400);
  });

  it('takes a large file on its own at a folder path', async () => {
    const w = await world();
    const m = (await (await publish(w, [])).json()) as { id: string };
    const r = await w.go(`/api/pages/${m.id}/assets/clips/long.mp4`, { method: 'PUT', body: new Uint8Array(1000), headers: { 'content-length': '1000' } });
    expect(r.status).toBe(200);
    expect(((await r.json()) as { url: string }).url).toBe(`${ORIGIN}/play/${m.id}/assets/clips/long.mp4`);
    expect((await w.go(`/play/${m.id}/clips/long.mp4`)).status).toBe(200);
    expect((await w.go(`/api/pages/${m.id}/assets/clips%2F..%2Fx.mp4`, { method: 'PUT', body: new Uint8Array(10), headers: { 'content-length': '10' } })).status).not.toBe(200);
  });

  it('refuses a path that climbs, starts at the root, has an empty or hidden part, a backslash, no extension, or runs too deep or long', async () => {
    const w = await world();
    for (const name of ['../x.js', 'a/../b.js', '/x.js', 'a//b.js', './a.js', '.git/config.js', 'a\\b.js', 'img/', 'img/pic', 'a%2Fb.js', 'a/b c.js', 'img/pic.html', 'a/b/c/d/e/f/g/h/i.js', ['b', 'c', 'd', 'e'].map((c) => c.repeat(60)).join('/') + '/x.js']) {
      expect(kindOf(name), name).toBeNull();
      expect((await publish(w, [{ name, base64: btoa('1') }])).status, name).toBe(400);
    }
    expect(kindOf('a/b/c/d/e/f/g/h.js')).toBe('text/javascript');
    expect(kindOf('_astro/index.css')).toBe('text/css');
  });

  it('serves nothing but the page\'s own files: never its html, its data or a path that climbs out', async () => {
    const w = await world();
    const m = (await (await publish(w, [{ name: 'img/pic.jpg', base64: jpg }])).json()) as { id: string };
    for (const p of ['data.json', 'index.html', 'assets/../data.json', 'img/..%2F..%2Fdata.json', 'img%2Fpic.jpg', 'img//pic.jpg', 'data/x.json']) expect((await w.go(`/play/${m.id}/${p}`)).status, p).toBe(404);
  });
});

type Page = { setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; waitForTimeout(ms: number): Promise<void>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;

describe.skipIf(!browser)('a single scene is not split into a front and a back', { timeout: 30_000 }, () => {
  it('keeps its own time past its end and never says it has a back', async () => {
    const page = await browser!.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await page.setContent(`<!doctype html><html><head><script>window.__f=[];addEventListener('message',function(e){if(e.data&&e.data.tiffin==='face')window.__f.push(e.data.back)});</script><script>${BRIDGE_CLIENT}</script></head><body><canvas></canvas>
<script>var t0=performance.now();(function f(){var t=(performance.now()-t0)/1000;tiffinTime(Math.min(t,0.5),0.5);requestAnimationFrame(f)})();</script></body></html>`);
      await page.waitForTimeout(1500);
      expect(await page.evaluate('window.__f')).toEqual([]);
    } finally { await page.close(); }
  });
});
