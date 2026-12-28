import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { d1 } from './d1.js';

/*
 * find_in_lounge names where a work was made from (2026-12-28, the 30-day review): a spin-off whose original stands in the
 * Lounge carries `made_from`, the version it came from (pg_x@3, or pg_x where the version is not known), and the original's
 * title, quoted. Lineage that is not public is never named: the same rule as sourceFor (src/page/views.ts) — an original
 * in the Lounge, or one whose Lounge copy is up. Nothing says that something was left out.
 */
const ORIGIN = 'https://staging.tiffin.club', T = 'a'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

interface Page { title: string; lounge?: number | null; from?: string | null; version?: number | null; copyOf?: string | null; cat?: string }

async function world() {
  const { db, raw } = d1();
  for (const [p, name] of [['p1', 'Ana'], ['p2', 'Ben']]) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p!, p! + '@x', name!);
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T), Date.now() + 3_600_000);
  let n = 0;
  const page = (p: Page): string => {
    const i = ++n, id = 'pg_' + String(i).padStart(12, '0');
    raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, 'p2', ?, ?, 1, 1)").run('tr_' + i, 'k' + i, p.title);
    raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, cover, origin, made_at, updated_at, lounge_at, place, feat, remixed_from, remixed_version, copy_of) VALUES (?, ?, 'p2', ?, '#123456', 'cover.jpg', 'person', ?, ?, ?, '', ?, ?, ?, ?)")
      .run(id, 'tr_' + i, p.title, i, i, p.lounge === undefined ? 1000 + i : p.lounge, JSON.stringify({ kind: 'scene', hue: 1, dark: true, motion: 1, cat: p.cat ?? 'life' }), p.from ?? null, p.version ?? null, p.copyOf ?? null);
    return id;
  };
  const find = async (about = 'koi'): Promise<{ works: { page: string; title: string; made_from?: string; made_from_title?: string }[]; text: string }> => {
    const r = (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'find_in_lounge', arguments: { about } } }) }), { DB: db, APP_ORIGIN: ORIGIN } as never)).json()) as { result: { content: { text: string }[]; structuredContent?: { works: { page: string; title: string; made_from?: string; made_from_title?: string }[] } } };
    return { works: r.result.structuredContent?.works ?? [], text: r.result.content[0]!.text };
  };
  return { db, page, find };
}

describe('find_in_lounge lineage', () => {
  it('names the original version a spin-off came from, where the original stands in the Lounge', async () => {
    const w = await world();
    const a = w.page({ title: 'koi clock' }), b = w.page({ title: 'koi clock, my town', from: a, version: 2 });
    const c = w.page({ title: 'koi hours', from: a, version: null });
    const got = await w.find();
    const of = (id: string) => got.works.find((x) => x.page === id)!;
    expect(of(a).made_from).toBeUndefined();
    expect([of(b).made_from, of(b).made_from_title]).toEqual([`${a}@2`, 'koi clock']);
    expect([of(c).made_from, of(c).made_from_title]).toEqual([a, 'koi clock']);
    expect(got.text).toContain(`a spin-off of ${a}@2`);
    expect(got.text).toContain(`"made_from":"${a}@2"`);
  });
  it('names none whose original is not public, nor through a work left out of the Lounge', async () => {
    const w = await world();
    const secret = w.page({ title: 'koi secret', lounge: null });
    const d = w.page({ title: 'koi from a secret', from: secret, version: 1 });
    const hidden = w.page({ title: 'koi hidden original', lounge: null });
    const e = w.page({ title: 'koi from a hidden one', from: hidden, version: 1 });
    const got = await w.find();
    const of = (id: string) => got.works.find((x) => x.page === id)!;
    expect([of(d).made_from, of(d).made_from_title]).toEqual([undefined, undefined]);
    expect([of(e).made_from, of(e).made_from_title]).toEqual([undefined, undefined]);
    expect(got.text).not.toContain('a spin-off of');
  });
  it('names the original where only its Lounge copy is up', async () => {
    const w = await world();
    const f = w.page({ title: 'koi original', lounge: null });
    w.page({ title: 'koi original copy', lounge: 1001, copyOf: f });
    const g = w.page({ title: 'koi from the copy line', from: f, version: 3 });
    const got = await w.find();
    expect(got.works.find((x) => x.page === g)!.made_from).toBe(`${f}@3`);
  });
});
