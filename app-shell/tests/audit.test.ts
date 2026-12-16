import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { pages } from '../src/page/bundle.js';
import { PHONE } from '../src/make/critic.js';
import { d1 } from './d1.js';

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
