import { afterEach, describe, expect, it, vi } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { connector } from '../src/connector/routes.js';
import { PHONE } from '../src/make/critic.js';
import { handle } from '../src/worker.js';
import { ASSETS } from './assets.js';
import { d1 } from './d1.js';
import { rememberPreview } from '../src/page/previewed.js';
// @ts-expect-error: a plain module of the eval runner (tools/mcp-eval), with no types
import { caller, runAll, testBearer, zip } from '../../tools/mcp-eval/run.mjs';
// @ts-expect-error: as above
import { SCENARIOS, answerOf, page } from '../../tools/mcp-eval/scenarios.mjs';
import { sentTo } from './box.js';

/*
 * The MCP eval (tools/mcp-eval) runs on a twin against the live connector; here it runs against the connector's own code,
 * with C-Side answering by what each fixture page is, so the scenarios and what they judge are held in CI: a change that
 * breaks what an agent is told (its link, its advice by screen, a refusal's reason) fails here before it reaches staging.
 */
const ORIGIN = 'https://staging.tiffin.club', T1 = 'a'.repeat(32), SHOT = '/9j/' + 'A'.repeat(40);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);

function bucket(): R2Bucket {
  const kept = new Map<string, Uint8Array>();
  return {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, httpMetadata: {}, arrayBuffer: async () => o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength), text: async () => new TextDecoder().decode(o), body: new Blob([o]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.entries()].filter(([k]) => k.startsWith(o.prefix)).map(([key, v]) => ({ key, size: v.byteLength })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
}

/** C-Side, answering by the fixture: the column page spills on a tablet and keeps to a column on the web; one throws; one reaches out. */
const OVER = { kind: 'H_OVERFLOW', selector: 'h1.title "Tide pools at dusk"', px: 'the page scrolls 520 px sideways', css: 'font-size: 150px; white-space: nowrap' };
function eyes(phoneOf: (page: string) => { errors: string[] } | null = () => ({ errors: [] })): Fetcher {
  return { fetch: async (_u: string, init: RequestInit) => {
    const b = await sentTo(init) as unknown as { page?: string; loads: { viewport: { width: number }; html?: string; maxMs?: number; steps: { shot?: unknown; touch?: { path: unknown } }[] }[] };
    // preview_page: every step answered as a page that plays cleanly would (a picture, no defects, no words thrown).
    if (b.loads[0]?.maxMs) return Response.json({ outs: b.loads.map((l) => ({ ok: true, errors: [], outputs: l.steps.map((s) => s.shot ? SHOT : s.touch ? s.touch.path : []) })) });
    const page = b.page ?? b.loads[0]?.html ?? '', column = page.includes('max-width:430px'), throws = page.includes('missing-canvas');
    const seen = phoneOf(page);
    if (!seen) return new Response('no box', { status: 502 });
    const phone = { ok: true, outputs: PHONE.names.map((n) => ({ p1: SHOT, p2: SHOT + 'M', p3: SHOT + 'B', p4: SHOT + 'C', frames: 5, front: [] } as Record<string, unknown>)[n] ?? null),
      errors: throws ? ["TypeError: null is not an object (evaluating 'c.getContext')"] : seen.errors, asked: page.includes('example.com') ? ['https://example.com/tides.json'] : [] };
    return Response.json({ outs: b.loads.map((l) => l.viewport.width === 390 ? phone
      : l.viewport.width === 1440 ? { ok: true, outputs: [null, column ? { span: 0.3, from: 0, to: 430 } : { span: 0.96, from: 20, to: 1420 }, []] }
        : { ok: true, outputs: [null, column && l.viewport.width >= 600 && l.viewport.width <= 1100 ? [OVER] : [], null, []] }) });
  } } as unknown as Fetcher;
}

async function world(phoneOf?: Parameters<typeof eyes>[0]) {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T1), Date.now() + 3_600_000);
  const env = { DB: db, R2: bucket(), APP_ORIGIN: ORIGIN, CSIDE: eyes(phoneOf) };
  let n = 0;
  const call = async (name: string, args: unknown) => {
    // preview_page had played this page first (publish_page of an app's page is refused until then: src/page/previewed.ts).
    if (name === 'publish_page' && args && typeof args === 'object' && 'html' in args) await rememberPreview(db, 'p1', args as Record<string, unknown>);
    return answerOf(await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T1, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: args } }) }), env as never)).json());
  };
  const put = async (url: string, body: Uint8Array) => { const r = (await connector(new Request(url, { method: 'PUT', body, headers: { 'content-length': String(body.length) } }), env as never))!; return { ok: r.ok, status: r.status, bytes: body.length }; };
  return { call, put };
}

describe('the MCP eval, run against the connector\'s own code', () => {
  it('names seventeen scenarios: upload, resend, advice by screen, fix, preview, update, a large bundle, three refusals and seven of 3D', () => {
    expect(SCENARIOS.map((s: { id: string }) => s.id)).toEqual(['upload-clean', 'resend-same', 'upload-screens', 'fix-from-advice', 'preview', 'update-keeps-link', 'large-bundle', 'refuse-reach', 'refuse-throws', 'refuse-nothing',
      '3d-guide', '3d-scene', '3d-glb', '3d-splats', '3d-no-resize', '3d-cdn-three', '3d-publish']);
  });

  it('every scenario the in-process connector can play passes, and the advice by screen goes away once fixed', async () => {
    const w = await world();
    // preview_page plays its own load on C-Side's frames, which this C-Side does not draw: it is held by tests/preview.test.ts.
    const { scenarios, made } = await runAll({ call: w.call, put: w.put, only: SCENARIOS.map((s: { id: string }) => s.id).filter((id: string) => id !== 'preview'), run: 't' });
    const failed = scenarios.filter((s: { pass: boolean }) => !s.pass);
    expect(failed, JSON.stringify(failed, null, 1)).toEqual([]);
    const by = Object.fromEntries(scenarios.map((s: { id: string; metrics: unknown }) => [s.id, s.metrics]));
    expect(by['upload-screens']).toMatchObject({ phone: 'ok', tablet_fixes: ['H_OVERFLOW', 'H_OVERFLOW', 'H_OVERFLOW'], web_fixes: ['WIDE_COLUMN'] });
    expect(by['fix-from-advice']).toEqual({ before: { tablet: 3, web: 1 }, after: { tablet: 0, web: 0 } });
    expect(by['upload-clean']).toMatchObject({ link_in_structured: true, devices: true, phone: 'ok', tablet: 'ok', web: 'ok' });
    expect(made.length).toBeGreaterThanOrEqual(3);
    // 3D: the guide names the one three, a .glb's loader and mixer, splats and refitting; the two mistakes are told their fix.
    expect(by['3d-guide']).toEqual({ pinned_three: true, addons: true, gltf: true, mixer: true, refit: true, splats: true });
    expect(by['3d-no-resize']).toMatchObject({ told: true });
    expect(by['3d-cdn-three']).toMatchObject({ told: true });
  });

  /*
   * hermes 12-23: every page with OrbitControls was refused at publishing (the look's own finger could not be let go), while
   * the five 3D scenarios, which only preview, all passed. This one publishes, and passes only on a look made in this run.
   */
  describe('3d-publish', () => {
    const run = async (w: Awaited<ReturnType<typeof world>>, at: string) => (await runAll({ call: w.call, put: w.put, only: ['3d-publish'], run: at })) as { scenarios: { pass: boolean; note: string; metrics: Record<string, unknown> }[]; made: string[] };

    it('fails where the page is refused, and says why', async () => {
      const { scenarios: [s], made } = await run(await world(() => ({ errors: ["NotFoundError: Failed to execute 'releasePointerCapture' on 'Element'"] })), 't1');
      expect(s!.pass).toBe(false);
      expect(s!.note).toContain('releasePointerCapture');
      expect(made).toEqual([]);
    });

    it('fails where no browser looked, says so, and still leaves the page to the Trash', async () => {
      const { scenarios: [s], made } = await run(await world(() => null), 't1');
      expect(s).toMatchObject({ pass: false, metrics: { phone: 'unchecked' } });
      expect(s!.note).toContain('not looked at');
      expect(made).toHaveLength(1);
    });

    it('is looked at again on every run, never judged by a look kept from an earlier one (make/looks.ts)', async () => {
      let looks = 0;
      const w = await world(() => { looks++; return { errors: [] }; });
      expect((await run(w, 't1')).scenarios[0]).toMatchObject({ pass: true, metrics: { phone: 'ok', tablet: 'ok', web: 'ok' } });
      const first = looks;
      expect(first).toBeGreaterThan(0);
      expect((await run(w, 't2')).scenarios[0]!.pass).toBe(true);
      expect(looks).toBe(2 * first);
    });
  });

  it('every upload judged by its look is looked at again on the next run, and the same upload resent within one is not', async () => {
    const JUDGED = ['upload-clean', 'resend-same', 'upload-screens', 'fix-from-advice', 'refuse-reach', 'refuse-throws'];
    let looks = 0;
    const w = await world(() => { looks++; return { errors: [] }; });
    const looksOf = async (only: string[], run: string): Promise<number> => {
      const before = looks, { scenarios } = await runAll({ call: w.call, put: w.put, only, run }) as { scenarios: { id: string; pass: boolean }[] };
      expect(scenarios.filter((s) => !s.pass)).toEqual([]);
      return looks - before;
    };
    const first = await looksOf(JUDGED, 't1');
    expect(first).toBeGreaterThan(0);
    expect(await looksOf(JUDGED, 't2')).toBe(first);
    expect(await looksOf(JUDGED.filter((id) => id !== 'resend-same'), 't3')).toBe(first);
  });

  it('makes its 3D files the same every run: a .glb with one clip, and splats 32 bytes each', async () => {
    // @ts-expect-error: as above
    const { cubeGlb, ringSplat } = await import('../../tools/mcp-eval/scenarios.mjs');
    const g = cubeGlb() as Buffer, json = JSON.parse(g.subarray(20, 20 + g.readUInt32LE(12)).toString()) as { animations: unknown[]; accessors: unknown[] };
    expect([g.subarray(0, 4).toString(), g.readUInt32LE(8)]).toEqual(['glTF', g.length]);
    expect(json.animations).toHaveLength(1);
    expect((ringSplat() as Buffer).length).toBe(3000 * 32);
    expect((cubeGlb() as Buffer).equals(g)).toBe(true);
  });

  it('the column fixture spills only between a phone and the web, so the web is measured for its column alone', () => {
    // Staging 12-22: with the 150 px title on every wide screen too, the web's front spanned 81% and WIDE_COLUMN was never said.
    expect(page('screens')).toContain('@media (min-width:600px) and (max-width:1100px)');
  });

  it('zips a built folder as a twin unzips it', () => {
    const z = zip([['index.html', '<p>x</p>'], ['a/b.txt', 'hello']]) as Buffer;
    expect(z.subarray(0, 4).toString('hex')).toBe('504b0304');
    expect(z.includes(Buffer.from('a/b.txt'))).toBe(true);
  });
});

describe('the MCP eval signs in as a new test person', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('through the worker\'s own test sign-in, join and OAuth, to a bearer the connector takes', async () => {
    // Staging 12-22: the sign-in was sent without `x-tiffin` and refused 403 FORBIDDEN, so the eval never connected.
    const { db, raw } = d1(), key = 'k'.repeat(32);
    const env = { DB: db, R2: bucket(), APP_ORIGIN: ORIGIN, TEST_KEY: key, ASSETS };
    vi.stubGlobal('fetch', (u: string, init?: RequestInit) => handle(new Request(u, init), env as never));
    const bearer = await testBearer(ORIGIN, key) as string;
    expect(raw.prepare('SELECT count(*) AS n FROM people').get()).toEqual({ n: 1 });
    const guide = await caller(ORIGIN, bearer)('find_capabilities', { kind: 'frame' });
    expect(guide.error, JSON.stringify(guide)).toBeFalsy();
    await expect(testBearer(ORIGIN, 'x'.repeat(32))).rejects.toThrow('test sign-in: 404');
  });
});
