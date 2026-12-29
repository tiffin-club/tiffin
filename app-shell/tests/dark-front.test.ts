import { describe, expect, it } from 'vitest';
import { d1 } from './d1.js';
import { BOX_WAIT_S, COVER_NAME, putFront, SETTLED_MS, type CoversEnv } from '../src/page/covers.js';
import { asDark, darkMissing, followsPhone } from '../src/page/dark.js';
import { DARK_NAME, houseShot } from '../src/page/shots.js';
import { sharedShell } from '../src/page/share.js';
import { cardLook, shotFor } from '../web/src/badge.js';
import { waitStyle } from '../web/src/ready.js';
import { sentTo } from './box.js';

/*
 * 12-24, on staging: the Lounge's first work followed the phone, and its cover had been shot in C-Side's light browser. On a dark phone the app
 * opened on a white screen that turned dark as the work came up.
 */
const JPEG = '/9j/' + 'Q'.repeat(8000), T = 1_800_000_000_000;
const FOLLOWS = '<html><head><style>body{background:#fff}@media (prefers-color-scheme: dark){body{background:#111}}</style></head><body>x</body></html>';

function world(answer: () => Response = () => Response.json({ outs: [{ ok: true, outputs: [null, JPEG, null, JPEG] }] })) {
  const { db, raw } = d1(), keys = new Map<string, Uint8Array>(), asked: { html: string; files: { name: string; base64: string }[] }[] = [];
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'g_1', 'tides', 'Tides', 1, 1)").run();
  const put = async (k: string, v: string | Uint8Array): Promise<void> => { keys.set(k, typeof v === 'string' ? new TextEncoder().encode(v) : v); };
  const obj = (k: string) => { const b = keys.get(k)!; return { key: k, size: b.length, text: async () => new TextDecoder().decode(b), arrayBuffer: async () => b.buffer, httpMetadata: {} }; };
  const R2 = { put, get: async (k: string) => (keys.has(k) ? obj(k) : null), delete: async (k: string) => { keys.delete(k); }, list: async ({ prefix }: { prefix: string }) => ({ objects: [...keys.keys()].filter((k) => k.startsWith(prefix)).map(obj) }) };
  const CSIDE = { fetch: async (_u: string, i: RequestInit) => { const b = await sentTo(i); asked.push({ html: b.loads[0]!.html!, files: b.files }); return answer(); } };
  const page = (id: string, html: string, cover = COVER_NAME): void => {
    raw.prepare('INSERT INTO pages (id, track_id, made_by, title, cover, made_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, 'tr_1', 'g_1', id, cover, T - SETTLED_MS - 1, T - SETTLED_MS - 1);
    void put(`pages/${id}/index.html`, html);
  };
  return { env: { DB: db, R2, CSIDE } as unknown as CoversEnv, raw, keys, asked, page };
}

describe('a page that follows the phone is shot as a dark phone shows it too', () => {
  it('is known by what it asks, in its html, style or script, and reads as dark', () => {
    for (const t of [FOLLOWS, "matchMedia('(prefers-color-scheme:light)')", ':root{color-scheme:light dark}', '<meta name="color-scheme" content="dark light">']) expect(followsPhone(t), t).toBe(true);
    for (const t of ['<body>x</body>', ':root{color-scheme:dark}', '@media (prefers-reduced-motion: reduce){}']) expect(followsPhone(t), t).toBe(false);
    expect(asDark('@media (prefers-color-scheme: dark){a}@media (prefers-color-scheme:light){b}')).toBe('@media (min-width: 0px){a}@media (max-width: 0px){b}');
    expect(asDark(':root{color-scheme:light dark}')).toBe(':root{color-scheme:dark}');
  });
  it('once, beside its first shot; a page that looks the same costs no box; a maker\'s own cover is left', async () => {
    const w = world();
    w.page('pg_follows', FOLLOWS); w.page('pg_same', '<html><body>x</body></html>'); w.page('pg_theirs', FOLLOWS, 'cover.jpg');
    expect(await darkMissing(w.env, 6, T)).toEqual({ shot: ['pg_follows'], failed: [] });
    expect(w.asked).toHaveLength(1); expect(w.asked[0]!.html).toContain('@media (min-width: 0px)');
    expect([...w.keys.keys()].filter((k) => k.endsWith(DARK_NAME))).toEqual([`pages/pg_follows/assets/${DARK_NAME}`]);
    expect(await darkMissing(w.env, 6, T)).toEqual({ shot: [], failed: [] }); expect(w.asked).toHaveLength(1);
  });
  it('again when it changes, and its dark shot goes once it follows no phone', async () => {
    const w = world(); w.page('pg_a', FOLLOWS); await darkMissing(w.env, 6, T);
    w.keys.set('pages/pg_a/index.html', new TextEncoder().encode('<html><body>y</body></html>')); w.raw.prepare('UPDATE pages SET updated_at = ? WHERE id = ?').run(T, 'pg_a');
    await darkMissing(w.env, 6, T + SETTLED_MS + 1);
    expect(w.keys.has(`pages/pg_a/assets/${DARK_NAME}`)).toBe(false);
  });
  it('goes when a new front takes the first one\'s place, so no dark phone is shown the screen before', async () => {
    const w = world(); w.page('pg_a', FOLLOWS); await darkMissing(w.env, 6, T);
    expect(w.keys.has(`pages/pg_a/assets/${DARK_NAME}`)).toBe(true);
    await putFront(w.env.R2!, 'pg_a', new Uint8Array([1]));
    expect(w.keys.has(`pages/pg_a/assets/${DARK_NAME}`)).toBe(false); expect(w.keys.has(`pages/pg_a/assets/${COVER_NAME}`)).toBe(true);
  });
  it('is shot only for the pages of the place that shoots it', async () => {
    const w = world(); w.page('pg_core', FOLLOWS); w.page('pg_own', FOLLOWS); w.raw.exec("UPDATE pages SET place = 'hermes' WHERE id = 'pg_own'");
    expect(await darkMissing({ ...w.env, PLACE: 'hermes' }, 6, T)).toEqual({ shot: ['pg_own'], failed: [] });
  });
  it('waits for a box that is down, and leaves a page that fails twice with its one shot', async () => {
    const down = world(() => new Response('starting', { status: 503 })); down.page('pg_a', FOLLOWS);
    expect((await darkMissing(down.env, 6, T)).down).toMatch(/503/);
    // The page waits (boxFailed): the next tick asks no box for it.
    expect(await darkMissing(down.env, 6, T + 60_000)).toEqual({ shot: [], failed: [] });
    expect((await darkMissing(down.env, 6, T + BOX_WAIT_S[0] * 1000 + 1)).down).toMatch(/503/);
    const bad = world(() => Response.json({ outs: [{ ok: false }] })); bad.page('pg_b', FOLLOWS);
    expect((await darkMissing(bad.env, 6, T)).failed).toEqual(['pg_b']); expect((await darkMissing(bad.env, 6, T + 60_000)).failed).toEqual([]);
    expect((await darkMissing(bad.env, 6, T + 86_400_001)).failed).toEqual(['pg_b']); expect((await darkMissing(bad.env, 6, T + 3 * 86_400_000)).failed).toEqual([]);
  });
  it('is never taken for one of the maker\'s files', () => { expect([COVER_NAME, DARK_NAME, 'cover.jpg'].map(houseShot)).toEqual([true, true, false]); });
});

describe('the app shows the shot its phone will show', () => {
  const ours = '/play/pg_1/assets/tiffin-front.jpg?k=1';
  it('tiffin\'s own on a dark phone, and never another name for a maker\'s picture', () => {
    expect(shotFor(ours, true)).toBe('/play/pg_1/assets/tiffin-front-dark.jpg?k=1'); expect(shotFor(ours, false)).toBe(ours);
    expect(shotFor('/play/pg_1/assets/cover.jpg', true)).toBe('/play/pg_1/assets/cover.jpg');
  });
  it('on its card and on the wait alike', () => {
    const g = globalThis as { matchMedia?: unknown }, was = g.matchMedia; g.matchMedia = () => ({ matches: true });
    try { expect(JSON.stringify([cardLook({ color: '#111', cover: ours }), waitStyle({ cover: ours })]).match(/tiffin-front-dark/g)).toHaveLength(2); } finally { g.matchMedia = was; }
  });
  it('and by its link, chosen by the phone before any script', async () => {
    const shell = (cover: string) => sharedShell('<html><head></head><body><div id="opening"></div></body></html>', { prepare: () => ({ bind: () => ({ first: async () => ({ id: 'pg_1f655k1g006y3h4v6e', title: 'A', cover, color: '#102030', made_by: 'p', link_gen: 1, lounge_at: 1, updated_at: 1 }) }) }) } as unknown as D1Database, 'pg_1f655k1g006y3h4v6e', 'https://staging.tiffin.club', '', async () => true);
    const two = (await shell(COVER_NAME))!, one = (await shell('cover.jpg'))!;
    expect(two).toMatch(/@media \(max-width: 719\.98px\) and \(prefers-color-scheme: dark\) \{ [^{]*#opening \{ background-image: url\("[^"]*tiffin-front-dark\.jpg"\); \} \}/);
    expect(two.match(/rel="preload" as="image"[^>]*media=/g)).toHaveLength(2);
    expect(one).not.toContain('tiffin-front-dark'); expect(one).toMatch(/<link rel="preload" as="image" href="[^"]*cover\.jpg">/);
  });
});
