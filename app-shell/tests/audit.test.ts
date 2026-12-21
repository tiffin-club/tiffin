import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { pages } from '../src/page/bundle.js';
import { PHONE } from '../src/make/critic.js';
import { d1 } from './d1.js';
import { audit } from '../src/page/audit.js';

/*
 * A kept page judged again by the five gates (spec M12): its owner asks, the page is played as it is kept, and its meta
 * keeps what the gates said now. The look here is a stand-in C-Side: it says what a box answers, not how good a page is.
 */
const PAGE = '<!doctype html><html><head><title>T</title></head><body><section class="face front"><canvas id="scene"></canvas></section><script>document.getElementById("scene").getContext("2d")</script></body></html>';

function world(outputs: Record<string, unknown>, down = false) {
  const { db, raw } = d1();
  const sessions: [string, string][] = [['g_1', 'tok1tok1tok1tok1'], ['g_2', 'tok2tok2tok2tok2']];
  for (const [id, sess] of sessions) {
    raw.prepare('INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, \'\', 1)').run(id, `${id}@x.example`, id);
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(createHash('sha256').update(sess).digest('hex'), id, Date.now() + 3_600_000);
  }
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'g_1', 'tides', 'Tides', 1, 1)").run();
  raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES ('pg_aaaaaaaaaaaa1', 'tr_1', 'g_1', 'T', 1, 1)").run();
  const r2 = new Map<string, string>([['pages/pg_aaaaaaaaaaaa1/index.html', PAGE]]);
  const R2 = { get: async (k: string) => (r2.has(k) ? { text: async () => r2.get(k)!, arrayBuffer: async () => new TextEncoder().encode(r2.get(k)!).buffer } : null), list: async () => ({ objects: [] }), put: async () => ({}) } as unknown as R2Bucket;
  const out = { ok: true, outputs: PHONE.names.map((n) => outputs[n] ?? null), errors: [] };
  const CSIDE = { fetch: async () => down ? new Response('C-Side box failed', { status: 502 }) : Response.json({ outs: [out, { ok: false }, { ok: false }, { ok: false }, { ok: false }] }) } as unknown as Fetcher;
  const ask = (token: string) => pages(new Request('https://staging.tiffin.club/api/pages/pg_aaaaaaaaaaaa1/audit', { method: 'POST', headers: { cookie: `tf_sess=${token}`, 'x-tiffin': '1', 'content-type': 'application/json' }, body: '{}' }), { DB: db, R2, CSIDE });
  return { raw, ask };
}

describe('a kept page judged again by the five gates', () => {
  const blank = [{ kind: 'CANVAS_BLANK', selector: 'canvas#scene', px: 'nothing was drawn: 390×844px of a see-through buffer', css: '' }];
  it('its owner asks: the page is played as kept, and its meta keeps what the gates say now', async () => {
    const w = world({ p1: 'A', p2: '/9j/front', p3: 'C', p4: '/9j/back', front: blank, frames: 4 });
    const r = await w.ask('tok1tok1tok1tok1');
    expect(r!.status).toBe(200);
    const body = await r!.json() as { gates: Record<string, unknown>; shots: Record<string, string> };
    expect(body.gates).toMatchObject({ g2: 'pass', g3: 'fail', says: [expect.stringContaining('CANVAS_BLANK')] });
    expect(body.shots).toEqual({ front: '/9j/front', back: '/9j/back' });
    // The page had no meta row: it is given one, with the gates.
    const row = w.raw.prepare("SELECT source, gate FROM page_meta WHERE page_id = 'pg_aaaaaaaaaaaa1'").get() as { source: string; gate: string };
    expect(row.source).toBe('tiffin');
    expect(JSON.parse(row.gate)).toMatchObject({ g3: 'fail' });
  });
  it('nobody else may ask', async () => {
    const w = world({ p1: 'A', p2: 'B' });
    expect((await w.ask('tok2tok2tok2tok2'))!.status).toBe(403);
    expect(w.raw.prepare("SELECT COUNT(*) AS n FROM page_meta").get()).toEqual({ n: 0 });
  });
  it('with no eyes to look, the gates it was kept under stay as they were, and it is said', async () => {
    const w = world({}, true);
    w.raw.prepare("INSERT INTO page_meta (page_id, source, at, gate) VALUES ('pg_aaaaaaaaaaaa1', 'tiffin', 1, '{\"g1\":\"pass\",\"g2\":\"pass\",\"g3\":\"fail\",\"g4\":\"unchecked\",\"g5\":\"pass\",\"says\":[],\"at\":1}')").run();
    const r = await w.ask('tok1tok1tok1tok1');
    expect(r!.status).toBe(503);
    expect(await r!.json()).toEqual({ error: 'NO_EYES' });
    const row = w.raw.prepare("SELECT gate FROM page_meta WHERE page_id = 'pg_aaaaaaaaaaaa1'").get() as { gate: string };
    expect(JSON.parse(row.gate).g3).toBe('fail');
  });
});

/*
 * A kept page judged again (src/page/audit.ts) is played with every file it has, as the publish look plays it
 * (tests/look-files.test.ts): its data, scripts, video and pictures at their paths, not only its pictures.
 */
describe('the owner\'s audit look', () => {
  it('sends every file a page has, by its path and type, not only its pictures', async () => {
    const { db } = d1(), keys = new Map<string, { bytes: Uint8Array; type?: string }>();
    const put = (k: string, s: string, type?: string): void => { keys.set(k, { bytes: new TextEncoder().encode(s), ...(type ? { type } : {}) }); };
    put('pages/pg_x/index.html', '<html><head></head><body><script src="js/app.js"></script></body></html>');
    put('pages/pg_x/assets/js/app.js', "fetch('sub/data.json')", 'text/javascript');
    put('pages/pg_x/assets/sub/data.json', '{"a":1}', 'application/json');
    put('pages/pg_x/assets/loop.mp4', 'mp4', 'video/mp4');
    put('pages/pg_x/assets/img/pic.jpg', 'jpg', 'image/jpeg');
    const obj = (k: string) => { const v = keys.get(k)!; return { key: k, size: v.bytes.length, text: async () => new TextDecoder().decode(v.bytes), arrayBuffer: async () => v.bytes.buffer, httpMetadata: v.type ? { contentType: v.type } : {} }; };
    const R2 = { get: async (k: string) => (keys.has(k) ? obj(k) : null), list: async ({ prefix }: { prefix: string }) => ({ objects: [...keys.keys()].filter((k) => k.startsWith(prefix)).map(obj) }) } as unknown as R2Bucket;
    let sent: { name: string; type: string }[] = [];
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => { sent = (JSON.parse(String(init.body)) as { files: { name: string; type: string }[] }).files; return Response.json({ outs: [] }); } } as unknown as Fetcher;
    await audit({ DB: db, R2, CSIDE }, 'g_1', 'pg_x');
    expect(sent.map((f) => [f.name, f.type]).sort()).toEqual([['img/pic.jpg', 'image/jpeg'], ['js/app.js', 'text/javascript'], ['loop.mp4', 'video/mp4'], ['sub/data.json', 'application/json']]);
  });
});
