import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { pages } from '../src/page/bundle.js';
import { PHONE } from '../src/make/critic.js';
import { THREE_OWN } from '../src/make/gate.js';
import { heldBy, playedBy } from '../src/make/inspect.js';
import { d1 } from './d1.js';

/*
 * A page a person uploads as it is (POST /api/pages, and the make run's takenAsIs) goes through the five gates as every
 * other page does (owner 12-16): one that draws nothing or throws is not kept. Their own page is not held to the house's
 * static floor (faces, calm): only to what the phone measured. With no eyes it is kept, marked unchecked.
 * The look here is a stand-in C-Side: it says what a box answers, not how good a page is.
 */
const CANVAS = '<!doctype html><html><head><title>Mine</title></head><body><canvas id="scene"></canvas><script>document.getElementById("scene").getContext("2d")</script></body></html>';

function world(outputs: Record<string, unknown> | null, errors: string[] = []) {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'g_1@x.example', 'A', '', 1)").run();
  raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(createHash('sha256').update('tok1tok1tok1tok1').digest('hex'), 'g_1', Date.now() + 3_600_000);
  const r2 = new Map<string, unknown>();
  const R2 = { get: async (k: string) => (r2.has(k) ? { text: async () => String(r2.get(k)) } : null), list: async () => ({ objects: [] }), put: async (k: string, v: unknown) => { r2.set(k, v); return {}; }, delete: async () => undefined } as unknown as R2Bucket;
  const out = { ok: true, outputs: PHONE.names.map((n) => outputs?.[n] ?? null), errors };
  const CSIDE = outputs ? { fetch: async () => Response.json({ outs: [out, { ok: false }, { ok: false }, { ok: false }, { ok: false }] }) } as unknown as Fetcher : undefined;
  const upload = async (html: string, more: object = {}) => {
    const r = await pages(new Request('https://staging.tiffin.club/api/pages', { method: 'POST', headers: { cookie: 'tf_sess=tok1tok1tok1tok1', 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Mine', subject: 'Uploads', html, ...more }) }), { DB: db, R2, ...(CSIDE ? { CSIDE } : {}) } as never);
    return { status: r!.status, body: await r!.json() as Record<string, unknown> };
  };
  const kept = () => (raw.prepare('SELECT COUNT(*) AS n FROM pages').get() as { n: number }).n;
  const meta = () => raw.prepare('SELECT gate, unchecked FROM page_meta').get() as { gate: string | null; unchecked: number } | undefined;
  return { upload, kept, meta };
}

describe("a person's own page goes through the five gates", () => {
  it('is played and judged as every maker\'s page is, tiffin\'s own included, and the static floor is advice to all', () => {
    for (const by of ['person', 'hermes', 'app:Claude', 'tiffin']) {
      expect(playedBy(by)).toBe('block');
      expect(heldBy(by)).toBe('advise');
    }
  });

  it('a canvas that draws nothing fails G3 and is not kept', async () => {
    const w = world({ p1: 'A', p2: '/9j/front', front: [{ kind: 'CANVAS_BLANK', selector: 'canvas#scene', px: 'nothing was drawn', css: '' }], frames: 4 });
    const r = await w.upload(CANVAS);
    expect(r.status).toBe(422);
    expect(r.body).toMatchObject({ error: 'CHECK_FAILED', gates: { g3: 'fail' } });
    expect(w.kept()).toBe(0);
  });

  it('a page that throws as it plays fails G2 and is not kept', async () => {
    const w = world({ p1: 'A', p2: '/9j/front', frames: 4 }, ["TypeError: Cannot read properties of null (reading 'boom')"]);
    const r = await w.upload(CANVAS.replace('getContext("2d")', 'getContext("2d"); null.boom()'));
    expect(r.status).toBe(422);
    expect(r.body).toMatchObject({ error: 'CHECK_FAILED', gates: { g2: 'fail' } });
    expect(w.kept()).toBe(0);
  });

  it('a file that carries the whole of three.js is kept, and its maker is told what serves it instead', async () => {
    const w = world({ p1: 'A', p2: '/9j/front', frames: 4 }), html = '<!doctype html><html><head><title>Mine</title></head><body><h1>Tide</h1><script type="module" src="assets/app.js"></script></body></html>';
    const sent = async (js: string) => { const r = await w.upload(html, { assets: [{ name: 'app.js', base64: Buffer.from(js).toString('base64') }] }); expect(r.status).toBe(200); return ((r.body.advice ?? []) as string[]).filter((x) => x.includes('three')); };
    expect(await sent('console.warn("WARNING: Multiple instances of Three.js being imported.")')).toEqual([THREE_OWN]);
    expect(await sent("import * as THREE from 'three'; new THREE.Scene();")).toEqual([]);
  });

  it('a page that plays is kept with the gates it was judged by, though it has no faces or calm rule', async () => {
    const w = world({ p1: 'A', p2: '/9j/front', frames: 4 });
    const r = await w.upload('<!doctype html><html><head><title>Mine</title></head><body><main><h1>Tide table</h1><p>High 06:12</p></main></body></html>');
    expect(r.status).toBe(200);
    expect(w.kept()).toBe(1);
    expect(JSON.parse(w.meta()!.gate!)).toMatchObject({ g2: 'pass' });
    expect(w.meta()!.unchecked).not.toBe(1);
  });

  it('with no C-Side it is kept as before, marked unchecked', async () => {
    const w = world(null);
    const r = await w.upload(CANVAS);
    expect(r.status).toBe(200);
    expect(w.kept()).toBe(1);
    expect(w.meta()!.unchecked).toBe(1);
  });

  // Measured 12-16 with C-Side's own box (tools/smoke/gate.mjs): a plain page of text fails G3 ("the front does not move")
  // and G5 (EMPTY_SCREEN, 1.4%) by the house's motion and layout rules. Their own page is refused only for what is never
  // kept: a throw, nothing drawn on its canvas, a face with nothing at all on it, a reach outside. The rest is recorded.
  it('a still page of plain text is kept: the house\'s motion and layout rules are recorded, not held to', async () => {
    const w = world({ p1: 'A', p2: 'A', frames: 4, front: [{ kind: 'EMPTY_SCREEN', selector: 'body', px: '1.4% of the screen holds anything', css: '', at: 'iPhone 16 front' }] });
    const r = await w.upload('<!doctype html><html><head><title>Mine</title></head><body><main><h1>Tide table</h1></main></body></html>');
    expect(r.status).toBe(200);
    expect(w.kept()).toBe(1);
  });

  it('a face with nothing at all on it is not kept', async () => {
    const w = world({ p1: 'A', p2: '/9j/front', frames: 4, front: [{ kind: 'EMPTY_SCREEN', selector: 'body', px: '0% of the screen holds anything', css: '', at: 'iPhone 16 front' }] });
    const r = await w.upload('<!doctype html><html><head><title>Mine</title></head><body style="background:#000"></body></html>');
    expect(r.status).toBe(422);
    expect(w.kept()).toBe(0);
  });
});
