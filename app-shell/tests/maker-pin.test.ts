import { describe, expect, it, vi } from 'vitest';
import { handle } from '../src/worker.js';
import { d1 } from './d1.js';
import { r2 } from './squirrel-world.js';

/*
 * A maker pins up to three of their Lounge works to the top of their @name page (owner 12-21, after the Claude profile
 * benchmark: three pinned, the rest newest first). Only the page's own maker pins; a fourth pin lets the oldest go.
 */
const STG = 'https://staging.tiffin.club';
const ASSETS = { fetch: async () => new Response('shell', { headers: { 'content-type': 'text/html' } }) } as unknown as Fetcher;
type Shared = ReturnType<typeof d1>;
const R2 = r2();
const envOf = (s: Shared) => ({ DB: s.db, R2, APP_ORIGIN: STG, STAGING_PASS: 'phrase', ASSETS }) as never;
const call = (s: Shared, cookie: string | null, method: string, path: string, body?: unknown) =>
  handle(new Request(STG + path, { method, headers: { 'x-tiffin': '1', ...(cookie ? { cookie } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) }), envOf(s));

async function person(s: Shared): Promise<{ cookie: string; id: string }> {
  const jar = new Map<string, string>();
  for (const [path, body] of [['/api/me'], ['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]] as const) {
    const r = await handle(new Request(STG + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body ? { body: JSON.stringify(body) } : {}) }), envOf(s));
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
  }
  return { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), id: (s.raw.prepare('SELECT id FROM people ORDER BY rowid DESC LIMIT 1').get() as { id: string }).id };
}
const ids = ['pg_aaaaaaaaaaaaaaaa1', 'pg_aaaaaaaaaaaaaaaa2', 'pg_aaaaaaaaaaaaaaaa3', 'pg_aaaaaaaaaaaaaaaa4', 'pg_aaaaaaaaaaaaaaaa5'];
async function setup() {
  const s = d1(), A = await person(s), B = await person(s);
  s.raw.exec(`UPDATE people SET name = 'Ada' WHERE id = '${A.id}'`);
  s.raw.exec(`INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_aaaaaaaaaaaaaaaaaa', '${A.id}', 'k', 'Knits', 1, 1)`);
  ids.forEach((id, i) => s.raw.exec(`INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, lounge_at, origin, place) VALUES ('${id}', 'tr_aaaaaaaaaaaaaaaaaa', '${A.id}', 'W${i + 1}', '#000', 1, 1, ${1_800_000_000_000 + i}, 'person', '')`));
  const maker = async (cookie: string | null) => (await (await call(s, cookie, 'GET', `/api/maker?page=${ids[0]}`)).json()) as { own?: boolean; pages: { id: string; pinned?: true }[] };
  const pin = (cookie: string | null, id: string, on = true) => call(s, cookie, 'POST', `/api/pages/${id}/pin`, { on });
  return { s, A, B, maker, pin };
}

describe("a maker's pinned works", () => {
  it('lists the newest Lounge works first until something is pinned, and tells only the maker the page is theirs', async () => {
    const { A, B, maker } = await setup();
    expect((await maker(null)).pages.map((p) => p.id)).toEqual([...ids].reverse());
    expect((await maker(A.cookie)).own).toBe(true);
    expect((await maker(B.cookie)).own).toBeFalsy();
    expect((await maker(null)).own).toBeFalsy();
  });
  it('puts pinned works first, the latest pin first, and lets the oldest go at a fourth', async () => {
    const { A, maker, pin } = await setup();
    for (const id of [ids[0]!, ids[1]!, ids[2]!]) expect((await pin(A.cookie, id)).status).toBe(200);
    let m = await maker(null);
    expect(m.pages.slice(0, 3).map((p) => p.id)).toEqual([ids[2], ids[1], ids[0]]);
    expect(m.pages.filter((p) => p.pinned).length).toBe(3);
    await pin(A.cookie, ids[3]!);
    m = await maker(null);
    expect(m.pages.filter((p) => p.pinned).map((p) => p.id)).toEqual([ids[3], ids[2], ids[1]]);
    await pin(A.cookie, ids[2]!, false);
    m = await maker(null);
    expect(m.pages.filter((p) => p.pinned).map((p) => p.id)).toEqual([ids[3], ids[1]]);
  });
  // Run 51200184180 (12-22): two pins in one millisecond had no order, so the list, and which pin a fourth lets go, was chance.
  it('keeps the order of pins made in the same millisecond', async () => {
    const { A, maker, pin } = await setup();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now());
    try {
      for (const id of [ids[2]!, ids[0]!, ids[3]!, ids[1]!]) expect((await pin(A.cookie, id)).status).toBe(200);
      expect((await maker(null)).pages.filter((p) => p.pinned).map((p) => p.id)).toEqual([ids[1], ids[3], ids[0]]);
    } finally { clock.mockRestore(); }
  });
  it('lets nobody but the maker pin', async () => {
    const { B, maker, pin } = await setup();
    expect((await pin(B.cookie, ids[0]!)).status).toBe(403);
    expect((await pin(null, ids[0]!)).status).toBe(401);
    expect((await maker(null)).pages.some((p) => p.pinned)).toBe(false);
  });
});

describe('the pin on the page', () => {
  it("is a 44 px switch on the maker's own tiles, and a still mark on a pinned tile of anyone else's", async () => {
    const { readFileSync } = await import('node:fs');
    const tsx = readFileSync(new URL('../web/src/Maker.tsx', import.meta.url), 'utf8');
    expect(tsx).toMatch(/m\.own \? <button className="maker-pin tap" type="button" role="switch" aria-checked=\{Boolean\(p\.pinned\)\}/);
    expect(tsx).toMatch(/: p\.pinned && <span className="maker-pin"/);
    expect(readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8')).toMatch(/\.maker-pin \{[^}]*width: 44px; height: 44px;/);
  });
});
