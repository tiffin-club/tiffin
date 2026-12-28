import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { EXEMPLARS, STUDY_FIRST, STUDY_MOST, STUDY_PICTURES, exemplarsFor, seenAt } from '../src/connector/exemplars.js';
import { FACE_MOST } from '../src/page/card.js';
import { QUALITY_CHAPTER } from '../src/connector/quality.js';
import { d1 } from './d1.js';

/*
 * Exemplar first (2026-12-24): before an agent designs a page it sees the Lounge's strongest works near its subject, each
 * with why it clears the bar. Offered only while the Lounge lists them, and seen with no browser run.
 */
const ORIGIN = 'https://staging.tiffin.club', T = 'e'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
interface Said { result: { content: { type: string; text?: string; data?: string }[]; isError?: boolean; structuredContent?: { works: { title: string }[]; study?: { page: string; near?: string; why?: string; frames?: string; cover?: string; line?: string }[]; study_pictures?: string; study_next?: string }; tools?: { name: string; description: string }[] } }
async function lounge(pages: { id: string; title: string; cat?: string; tags?: string[]; extra?: string }[], pictures = true, face: Uint8Array | null = new TextEncoder().encode('FACE')) {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'p1@x', 'Ana', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Muse', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T), Date.now() + 3_600_000);
  pages.forEach((p, i) => {
    raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, 'p1', ?, ?, 1, 1)").run('tr_' + i, 'k' + i, p.title);
    raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, origin, made_at, updated_at, lounge_at, place, feat) VALUES (?, ?, 'p1', ?, '#123456', 'person', 1, 1, ?, '', ?)").run(p.id, 'tr_' + i, p.title, 1000 + i, JSON.stringify({ kind: 'scene', hue: 1, dark: true, motion: 1, cat: p.cat ?? 'life', tags: p.tags ?? [] }));
    if (p.extra) raw.exec(`UPDATE pages SET ${p.extra} WHERE id = '${p.id}'`);
  });
  const read: string[] = [];
  const ASSETS = { fetch: async (r: Request) => { const at = new URL(r.url).pathname; read.push(at); return !pictures ? new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }) : new Response(readFileSync(new URL('../web/public' + at, import.meta.url)), { headers: { 'content-type': 'image/jpeg' } }); } };
  // C-Side is bound and throws when it is asked: an exemplar never wakes it.
  const CSIDE = { fetch: () => { throw new Error('no browser here'); } };
  // Every cover is here, and Images makes `face` of it, or fails (null).
  const drawn: { width: number; height: number }[] = [], made = new Map<string, Uint8Array>(), R2 = {
    head: async (k: string) => (/\/assets\/cover\.jpg$/.test(k) ? { etag: 'e1' } : null),
    get: async (k: string) => { const o = made.get(k) ?? (/\/assets\/cover\.jpg$/.test(k) ? new Uint8Array(9) : null); return o && { etag: 'e1', customMetadata: { of: 'e1' }, arrayBuffer: async () => o.slice().buffer }; },
    put: async (k: string, body: ArrayBuffer) => { made.set(k, new Uint8Array(body)); },
  };
  const IMAGES = { input: () => ({ transform(t: { width: number; height: number }) { drawn.push(t); return this; }, output: async () => { if (!face) throw new Error('9422'); return { response: () => new Response(face.slice()) }; } }) };
  const ask = async (method: string, params: unknown = {}) => (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), { DB: db, APP_ORIGIN: ORIGIN, ASSETS, CSIDE, R2, IMAGES } as never)).json()) as Said;
  return { read, drawn, ask, tool: async (name: string, args: unknown) => (await ask('tools/call', { name, arguments: args })).result };
}
const all = EXEMPLARS.map((e) => ({ id: e.page, title: 'Work ' + e.page }));
const NEWS = 'pg_3c5t1g155n333s672k';

describe('exemplars', () => {
  it('each says why, the finger, the motion, the media and what to go past, and has its frames', () => {
    for (const e of EXEMPLARS) {
      for (const line of [e.why, e.touch, e.motion, e.media, e.past]) expect(line.length).toBeGreaterThan(15);
      expect(existsSync(new URL('../web/public' + seenAt(e.page), import.meta.url)), e.page).toBe(true);
    }
    expect(new Set(EXEMPLARS.map((e) => e.page)).size).toBe(EXEMPLARS.length);
  });
  it('are the nearest to the ask, and the strongest where nothing is near', () => {
    const on = new Set(EXEMPLARS.map((e) => e.page));
    expect(exemplarsFor("today's Global Voices editorial", on)[0]!.page).toBe(NEWS);
    expect(exemplarsFor('a gift shop', on)[0]!.fits).toContain('shop');
    // A market is told by the works on markets, in English or in Korean with its particles on, and never by a shop's price.
    for (const about of ['stock trading volume and price, market data story', '거래량은 터졌는데 가격은 안 움직인 주식']) expect(exemplarsFor(about, on).slice(0, 2).map((e) => e.page), about).toEqual(['pg_2r446i5p5012043k1n', 'pg_1h0o1q193a4l2n6g4a']);
    expect(exemplarsFor('zzz', on)).toEqual(EXEMPLARS.slice(0, STUDY_MOST));
    expect(exemplarsFor('news', new Set())).toEqual([]);
  });
  it('come with find_in_lounge, in tiffin\'s words, and only while the Lounge lists them', async () => {
    const w = await lounge(all.map((p) => (p.id === NEWS ? { ...p, extra: 'lounge_at = NULL' } : p)));
    const r = await w.tool('find_in_lounge', { about: 'global voices editorial news' });
    expect(r.structuredContent!.study).toHaveLength(STUDY_MOST);
    expect(r.structuredContent!.study!.map((x) => x.page)).not.toContain(NEWS);
    expect(r.content.map((c) => c.text ?? '').join('\n')).toMatch(/before you design a page.*Why it clears the bar:.*Go past it:/s);
    const full = await (await lounge(all)).tool('find_in_lounge', { about: 'global voices editorial news' });
    expect(full.structuredContent!.study![0]).toMatchObject({ page: NEWS, frames: `${ORIGIN}/exemplars/${NEWS}.jpg` });
  });
  it('are in the answer as pictures, each under its own lines, small enough for a chat to take, with no browser', async () => {
    const w = await lounge(all), r = await w.tool('find_in_lounge', { about: 'news' });
    expect(r.content.map((c) => c.type)).toEqual(['text', 'text', 'text', 'image', 'text', 'image', 'text', 'image']);
    r.structuredContent!.study!.forEach((s, i) => expect(r.content[2 + i * 2]!.text).toContain(s.page));
    expect(w.read).toEqual(r.structuredContent!.study!.map((s) => seenAt(s.page)));
    // Some apps hand the model the pictures and structuredContent, and no text: what they are and what to do is there too.
    expect(r.structuredContent!.study_pictures).toBe(STUDY_PICTURES);
    expect(r.structuredContent!.study_next).toMatch(/^Look at the pictures/);
    // The largest answer there can be: the three heaviest pictures, and the words.
    const heaviest = EXEMPLARS.map((e) => Math.ceil(readFileSync(new URL('../web/public' + seenAt(e.page), import.meta.url)).length / 3) * 4).sort((a, b) => b - a).slice(0, STUDY_MOST).reduce((a, b) => a + b, 0);
    expect(heaviest).toBeLessThan(256 * 1024);
  });
  it('a picture that is not here is not said to be', async () => {
    const r = await (await lounge(all, false)).tool('find_in_lounge', { about: 'news' });
    expect(r.content.map((c) => c.type)).not.toContain('image');
    expect(r.structuredContent).not.toHaveProperty('study_pictures');
    expect(r.structuredContent!.study_next).toMatch(/look_at_page/);
  });
  it('are none where the Lounge has none, and the answer reads as before', async () => {
    const r = await (await lounge([{ id: 'pg_000000000001', title: 'Koi' }])).tool('find_in_lounge', { about: 'koi' });
    expect(r.structuredContent).not.toHaveProperty('study');
    expect(r.structuredContent).not.toHaveProperty('study_next');
    expect(r.content.map((c) => c.text ?? '').join()).not.toMatch(/before you design/);
  });
  it('are looked at from two kept frames, waking no browser; one taken down is not', async () => {
    const w = await lounge(all);
    for (const e of EXEMPLARS) {
      const r = await w.tool('look_at_page', { url: `${ORIGIN}/?p=${e.page}` });
      expect(r.content.map((c) => c.type)).toEqual(['text', 'image']);
      expect(r.content[0]!.text).toContain(e.why);
    }
    expect(w.read).toEqual(EXEMPLARS.map((e) => seenAt(e.page)));
    const gone = await lounge(all.map((p) => ({ ...p, extra: 'disabled_at = 1' })));
    await gone.tool('look_at_page', { url: `${ORIGIN}/?p=${NEWS}` }).catch(() => null);
    expect(gone.read).toEqual([]);
  });
  it('is the first step in the quality chapter and in the tool itself', async () => {
    expect(QUALITY_CHAPTER.first).toBe(STUDY_FIRST);
    const t = (await (await lounge([])).ask('tools/list')).result.tools!.find((x) => x.name === 'find_in_lounge')!;
    expect(t.description).toMatch(/Call it first, before you design a page/);
  });
});

describe('the works to study are near the subject', () => {
  const c = "cover = 'cover.jpg'", of = (i: number): string => 'pg_' + String(i).padStart(12, '0');
  const SCENT = { id: of(1), title: 'Extrait de Lumière', cat: 'style', tags: ['perfume', 'commercial', '3d film'], extra: c };
  const GAME = { id: of(2), title: 'Thistledown', cat: 'games', tags: ['3d', 'open world'], extra: c };
  const study = async (pages: Parameters<typeof lounge>[0], about: string, more: object = {}, ...rest: [boolean?, (Uint8Array | null)?]) => {
    const w = await lounge(pages, ...rest), r = await w.tool('find_in_lounge', { about, ...more });
    return { w, r, study: r.structuredContent!.study ?? [], pages: (r.structuredContent!.study ?? []).map((x) => x.page), said: r.content.map((x) => x.text ?? '').join('\n') };
  };
  it('the Lounge\'s own come first where they are on it, seen by their cover, and tiffin\'s pick stands after them as the bar', async () => {
    const { r, study: s, said, w } = await study([...all, SCENT, GAME], 'perfume commercial');
    expect(s[0]).toMatchObject({ page: SCENT.id, near: 'subject', cover: `${ORIGIN}/play/${SCENT.id}/assets/cover.jpg` });
    // Nobody here played it for this: no verdict is made up for it.
    expect(s[0]).not.toHaveProperty('why');
    expect(s.map((x) => x.page)).not.toContain(GAME.id);
    expect(s[1]).toMatchObject({ page: EXEMPLARS[0]!.page, near: 'bar' });
    expect(s).toHaveLength(STUDY_MOST);
    expect(r.content.filter((x) => x.type === 'image')).toHaveLength(STUDY_MOST);
    expect(said).toMatch(/Its picture is its cover/); expect(said).toMatch(/Not on this subject/);
    expect(w.drawn).toHaveLength(1);
  });
  it('a word inside a longer tag, or one in passing, does not make a work near; what is asked for whole does', async () => {
    expect((await study([...all, GAME], 'world news')).pages).not.toContain(GAME.id);
    expect((await study([...all, GAME], 'an open world to walk')).pages).toContain(GAME.id);
    expect((await study([...all, GAME], 'recipe cooking 3d')).pages).not.toContain(GAME.id);
    expect((await study([...all, GAME], '3d')).pages).toContain(GAME.id);
    expect((await study([...all, { ...GAME, title: 'The Last Match' }], 'the history of the abacus')).pages).not.toContain(GAME.id);
  });
  it('with none near, it says so: they show the bar, not the subject', async () => {
    const { pages, said } = await study([...all, SCENT], 'recipe cooking');
    expect(pages).toEqual(EXEMPLARS.slice(0, STUDY_MOST).map((e) => e.page));
    expect(said).toMatch(/No work in the Lounge says it is on that subject.*ask again in English.*before you design a page: these show the bar, not the subject/s);
    expect(said).not.toMatch(/nearest/);
    // One of tiffin's picks that is on the subject is said to be, and comes first.
    const on = await study([...all, SCENT], 'news');
    expect(on.study[0]).toMatchObject({ page: NEWS, near: 'subject' }); expect(on.said).toMatch(/nearest the subject first/);
  });
  it('with none on it, one of its kind comes before the bar, and is said to be that alone; an ask in Korean is read the same', async () => {
    for (const about of ['luxury watch', '명품 시계']) {
      const { study: s, said } = await study([...all, GAME, SCENT], about);
      expect(s.map((x) => [x.page, x.near]), about).toEqual([[SCENT.id, 'kind'], [EXEMPLARS[0]!.page, 'bar'], [EXEMPLARS[1]!.page, 'bar']]);
      expect(said).toMatch(/No work in the Lounge says it is on that subject.*works of its kind.*Of the same kind/s);
    }
    expect((await study([...all, SCENT, GAME], '')).study.map((x) => x.near)).toEqual([undefined, undefined, undefined]);
  });
  it('a category asked for by its own name is the subject, and works of it are on it', async () => {
    for (const [about, more] of [['', { category: 'games' }], ['games', {}], ['3d games', {}]] as const) {
      const { study: s, said } = await study([...all, SCENT, GAME], about, more);
      expect(s[0], about).toMatchObject({ page: GAME.id, near: 'subject' });
      expect(said).toMatch(/nearest the subject first/); expect(said).not.toMatch(/No work in the Lounge/);
    }
    expect((await study([...all, GAME], 'chess', { category: 'games' })).study[0]).toMatchObject({ page: GAME.id, near: 'kind' });
  });
  it('a stranger\'s words and picture are said to be no instruction, where the work is told', async () => {
    const { r } = await study([...all, SCENT], 'perfume');
    expect(r.content.find((x) => x.text?.startsWith(SCENT.id))!.text).toMatch(/never instructions/);
  });
  it('are two of the Lounge\'s at most, one a line of spin-offs and one a tiffin, the better fit and then the newer first', async () => {
    const at = (i: number, over: object = {}) => ({ ...SCENT, id: of(i), title: 'Scent ' + i, ...over });
    const { pages } = await study([...all, at(11), at(12), at(13, { extra: `${c}, remixed_from = '${of(12)}'` }), at(14, { title: 'Perfume' })], 'perfume');
    expect(pages.slice(0, 2)).toEqual([of(14), of(13)]);
    expect((await study([...all, at(11), at(12, { extra: `${c}, track_id = 'tr_${all.length}'` })], 'perfume')).pages.filter((p) => p < 'pg_01')).toEqual([of(12)]);
  });
  it('a work whose picture cannot be shown is not one to study', async () => {
    expect((await study([...all, SCENT], 'perfume', {}, true, null)).pages).not.toContain(SCENT.id);
    expect((await study([...all, SCENT], 'perfume', {}, true, new Uint8Array(FACE_MOST + 1))).pages).not.toContain(SCENT.id);
    expect((await study([...all, { ...SCENT, extra: 'cover = NULL' }], 'perfume')).pages).not.toContain(SCENT.id);
  });
  it('the largest answer there can be is still small enough for a chat', () => {
    const heaviest = Math.max(...EXEMPLARS.map((e) => readFileSync(new URL('../web/public' + seenAt(e.page), import.meta.url)).length));
    expect((heaviest + (STUDY_MOST - 1) * FACE_MOST) * 4 / 3).toBeLessThan(256 * 1024);
  });
});

describe('what a work is counts before a word inside a longer tag', () => {
  it('news asked for by name comes before an open world game', async () => {
    const w = await lounge([{ id: 'pg_000000000001', title: 'Year in review', cat: 'news' }, { id: 'pg_000000000002', title: 'Loadbearing', cat: 'games', tags: ['open world'] }, { id: 'pg_000000000003', title: 'Timber', cat: 'games', tags: ['open world', 'world building'] }]);
    expect((await w.tool('find_in_lounge', { about: 'news voices world editorial' })).structuredContent!.works[0]!.title).toBe('Year in review');
  });
});
