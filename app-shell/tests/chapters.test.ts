import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { marks } from '../src/marks/marks.js';
import { pages, publishPage } from '../src/page/bundle.js';
import { stores } from '../src/store/routes.js';
import { d1 } from './d1.js';
import { chaptersOf, mineTiffins } from '../src/page/chapters.js';

/*
 * A tiffin as a magazine (owner 2026-12-20, plan items 3 and 5): its chapters first to latest, for the sheet Focus and Mine
 * open on it (its maker sees them all, anyone else the ones in the Lounge); Mine's covers, the person's own tiffins and the
 * ones they saved; saving one keeps the way back and copies nothing.
 */
const ORIGIN = 'https://staging.tiffin.club';
const HTML = (h: string) => `<!doctype html><html><head><title>t</title></head><body><h1>${h}</h1></body></html>`;

function r2() {
  const kept = new Map<string, string>();
  return { put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : ''); return {}; }, get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)!, body: kept.get(k) } : null), head: async () => null, list: async () => ({ objects: [], truncated: false }), delete: async () => undefined } as unknown as R2Bucket;
}

async function world() {
  const shared = d1(), env = { DB: shared.db, R2: r2(), APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
  const jar = new Map<string, string>();
  const go = async (path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (init.method && init.method !== 'GET') headers.set('x-tiffin', '1');
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}) });
    const r = (await account(req, env as never)) ?? (await pages(req, env)) ?? (await marks(req, env as never)) ?? (await stores(req, env, []))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  const join = async () => { jar.clear(); await go('/api/me'); await go('/auth/test', { method: 'POST' }); await go('/api/age', { method: 'POST', body: { year: 1990 } }); await go('/api/join', { method: 'POST', body: {} }); };
  await join();
  const person = (shared.raw.prepare('SELECT id FROM people').get() as { id: string }).id;
  return { go, join, env, raw: shared.raw, person };
}
const publish = async (w: Awaited<ReturnType<typeof world>>, b: Record<string, unknown>) => {
  const [out] = await publishPage(w.env, w.person, { html: HTML(String(b.title)), ...b }, fetch, 'tiffin');
  return out as { id: string; tiffin: string };
};
type Sheet = { tiffin: { subject: string; own: boolean; saved: boolean }; chapters: { id: string; title: string; tr: string }[] };

describe('a tiffin\'s chapters', () => {
  it('are first to latest; its maker sees them all, anyone else only those in the Lounge', async () => {
    const w = await world();
    const one = await publish(w, { subject: 'F1 2026', title: 'Chapter one' });
    const two = await publish(w, { tiffin: one.tiffin, title: 'Chapter two' });
    await publish(w, { tiffin: one.tiffin, title: 'Chapter three' });
    w.raw.prepare('UPDATE pages SET made_at = made_at + rowid').run();
    const mine = (await (await w.go(`/api/tiffins/${one.tiffin}/chapters`)).json()) as Sheet;
    expect(mine.tiffin).toMatchObject({ subject: 'F1 2026', own: true });
    expect(mine.chapters.map((c) => c.title)).toEqual(['Chapter one', 'Chapter two', 'Chapter three']);
    for (const id of [one.id, two.id]) await w.go(`/api/pages/${id}/lounge`, { method: 'POST', body: { on: true } });
    await w.join();
    const theirs = (await (await w.go(`/api/tiffins/${one.tiffin}/chapters`)).json()) as Sheet;
    expect(theirs.tiffin.own).toBe(false);
    expect(theirs.chapters.map((c) => c.title)).toEqual(['Chapter one', 'Chapter two']);
  });
  it('a tiffin with nothing in the Lounge is not shown to anyone else', async () => {
    const w = await world();
    const one = await publish(w, { subject: 'Private notes', title: 'Mine alone' });
    await w.join();
    expect((await w.go(`/api/tiffins/${one.tiffin}/chapters`)).status).toBe(404);
  });
});

describe('Mine\'s tiffins', () => {
  it('are the person\'s own tiffins, then the ones they saved, as covers; saving asks for the app\'s own header', async () => {
    const w = await world();
    const f1 = await publish(w, { subject: 'F1 2026', title: 'Chapter one' });
    await w.go(`/api/pages/${f1.id}/lounge`, { method: 'POST', body: { on: true } });
    await w.join();
    const me = (w.raw.prepare('SELECT id FROM people ORDER BY rowid DESC').get() as { id: string }).id;
    w.person = me;
    await publish(w, { subject: 'Seoul benefits', title: 'December' });
    expect((await w.go(`/api/tiffins/${f1.tiffin}/save`, { method: 'POST' })).status).toBe(200);
    const list = ((await (await w.go('/api/mine/tiffins')).json()) as { tiffins: { subject: string; own: boolean; count: number }[] }).tiffins;
    expect(list.map((t) => [t.subject, t.own, t.count])).toEqual([['Seoul benefits', true, 1], ['F1 2026', false, 1]]);
    // Each cover names the chapter it shows, so a tap plays that page at once (no sheet first).
    expect((list as unknown as { id: string }[])[1]!.id).toBe(f1.id);
    expect(((await (await w.go(`/api/tiffins/${f1.tiffin}/chapters`)).json()) as Sheet).tiffin.saved).toBe(true);
    await w.go(`/api/tiffins/${f1.tiffin}/save`, { method: 'DELETE' });
    expect(((await (await w.go('/api/mine/tiffins')).json()) as { tiffins: unknown[] }).tiffins).toHaveLength(1);
    const forged = await stores(new Request(`https://staging.tiffin.club/api/tiffins/${f1.tiffin}/save`, { method: 'POST' }), w.env, []);
    expect(forged!.status).toBe(403);
  });

  it('each cover says how many of its chapters the person has seen, whether its latest is new to them, and when it began', async () => {
    const w = await world();
    const one = await publish(w, { subject: 'Tides', title: 'One' });
    await publish(w, { subject: 'Tides', title: 'Two' });
    const cover = async () => ((await (await w.go('/api/mine/tiffins')).json()) as { tiffins: { seen: number; fresh: boolean; began: number; count: number }[] }).tiffins[0]!;
    expect(await cover()).toMatchObject({ count: 2, seen: 0, fresh: true });
    await w.go(`/api/pages/${one.id}/seen`, { method: 'POST' });
    expect(await cover()).toMatchObject({ seen: 1, fresh: true });
    const two = (w.raw.prepare("SELECT id FROM pages WHERE title = 'Two'").get() as { id: string }).id;
    await w.go(`/api/pages/${two}/seen`, { method: 'POST' });
    const c = await cover();
    expect(c).toMatchObject({ seen: 2, fresh: false });
    expect(c.began).toBe((w.raw.prepare("SELECT made_at FROM pages WHERE title = 'One'").get() as { made_at: number }).made_at);
  });
});

describe('a tiffin moves', () => {
  it('to when a page of it was last sent or changed, or something was said to it; and comes with the page as it was before', async () => {
    const w = await world(), one = await publish(w, { subject: 'Tides', title: 'One' }), who = (w.raw.prepare('SELECT made_by FROM pages WHERE id = ?').get(one.id) as { made_by: string }).made_by;
    await publish(w, { subject: 'Rain', title: 'Rain' }); w.raw.prepare("UPDATE pages SET made_at = CASE id WHEN ? THEN 100 ELSE 200 END").run(one.id); w.raw.prepare('UPDATE page_versions SET at = 50').run();
    const mine = async () => await mineTiffins(w.env.DB, who), of = async (s: string) => (await mine()).find((t) => t.subject === s)!;
    expect([(await of('Tides')).latest, (await of('Rain')).latest]).toEqual([100, 200]); expect((await of('Tides')).was).toBeUndefined();
    for (const [n, by] of [[2, 'person'], [3, 'app:Claude'], [4, 'tiffin']] as const) w.raw.prepare("INSERT INTO page_versions (page_id, version, title, color, html_sha, files, by, via, at, shot) SELECT page_id, ?, title, '#101010', html_sha, files, ?, via, ?, ? FROM page_versions WHERE page_id = ? AND version = 1").run(n, by, n * 1000, n === 3 ? 'x' : null, one.id);
    // What tiffin mended by itself is no move of theirs.
    expect(await of('Tides')).toMatchObject({ latest: 3000, lined: true, count: 1, was: [{ cover: `/api/pages/${one.id}/versions/3/picture` }, { color: '#101010' }, {}] });
    w.raw.prepare("INSERT INTO asks (id, person_id, page_id, seen_id, gen, version, words, at, state) VALUES ('ak_1', ?, ?, ?, 0, 1, 'Snow', 9000, 'waiting')").run(who, one.id, one.id);
    expect((await of('Tides')).latest).toBe(9000); w.raw.prepare("UPDATE asks SET state = 'stopped'").run(); expect((await of('Tides')).latest).toBe(3000);
  });
});

describe('a tiffin of several in Mine', () => {
  const four = async () => {
    const w = await world(), ids: string[] = [];
    for (const title of ['One', 'Two', 'Three', 'Four', 'Five']) ids.push((await publish(w, { subject: 'Recipes', title })).id);
    w.raw.prepare('UPDATE pages SET made_at = made_at + rowid').run();
    const cover = async () => ((await (await w.go('/api/mine/tiffins')).json()) as { tiffins: { id: string; tr: string; title: string; at: number; count: number; seen: number; faces: { title: string }[]; line: { id: string; title: string; color: string; seen?: true }[] }[] }).tiffins[0]!;
    return { w, ids, cover };
  };
  it('shows its latest four chapters, and is gone on from the first while none was looked at', async () => {
    const { cover, ids } = await four();
    const c = await cover();
    expect(c.faces.map((f) => f.title)).toEqual(['Five', 'Four', 'Three', 'Two']);
    expect(c).toMatchObject({ id: ids[0], title: 'One', at: 1, count: 5 });
  });
  it('comes with every chapter it lays out, in the order and with the marks the chapters themselves come with', async () => {
    const { w, cover, ids } = await four();
    await w.go(`/api/pages/${ids[1]}/seen`, { method: 'POST' });
    const c = await cover(), { chapters } = (await (await w.go(`/api/tiffins/${c.tr}/chapters`)).json()) as { chapters: Record<string, unknown>[] };
    expect(c.line).toEqual(chapters.map(({ id, title, color, seen, cover: picture, lounge }) => ({ id, title, color, ...(picture ? { cover: picture } : {}), ...(lounge ? { lounge } : {}), ...(seen ? { seen } : {}) })));
    expect(c.line.map((p) => [p.title, Boolean(p.seen)])).toEqual([['One', false], ['Two', true], ['Three', false], ['Four', false], ['Five', false]]);
  });
  it('is gone on from the chapter looked at last, not the newest one made', async () => {
    const { w, cover, ids } = await four();
    for (const [i, at] of [[3, 100], [2, 200]] as const) {
      await w.go(`/api/pages/${ids[i]}/seen`, { method: 'POST' });
      w.raw.prepare('UPDATE page_seen SET at = ? WHERE page_id = ?').run(at, ids[i]!);
    }
    expect(await cover()).toMatchObject({ id: ids[2], title: 'Three', at: 3, seen: 2 });
    // Looked at again, the fourth is the one left last.
    w.raw.prepare('UPDATE page_seen SET at = 300 WHERE page_id = ?').run(ids[3]!);
    expect(await cover()).toMatchObject({ id: ids[3], at: 4 });
  });
  it('lays out the chapters its cover counts: none hidden from Mine, each saying whether it was looked at', async () => {
    const { w, cover, ids } = await four();
    await w.go(`/api/pages/${ids[0]}/seen`, { method: 'POST' });
    w.raw.prepare('UPDATE pages SET mine_hidden_at = 9 WHERE id = ?').run(ids[4]!);
    const c = await cover();
    const s = (await (await w.go(`/api/tiffins/${c.tr}/chapters`)).json()) as { chapters: { title: string; seen?: true }[] };
    expect(c.count).toBe(4);
    expect(s.chapters.map((x) => [x.title, x.seen])).toEqual([['One', true], ['Two', undefined], ['Three', undefined], ['Four', undefined]]);
  });
  it('lays out every chapter of a long one, the latest too', async () => {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
    raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'g_1', 'k', 'Long', 1, 1)").run();
    for (let i = 1; i <= 75; i++) raw.prepare('INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(`pg_${i}`, 'tr_1', 'g_1', `P${i}`, i, i);
    expect((await chaptersOf(db, 'tr_1', 'g_1', ''))!.chapters).toHaveLength(75);
  });
});

describe('on the screen', () => {
  const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
  it('Mine is the person\'s tiffins as covers on one screen; one chapter plays on a tap, several are laid out in Mine', () => {
    const app = read('App.tsx');
    expect(app).toMatch(/<MineCovers covers=\{covers\} asks=\{told\.list\} ais=\{theirs\} received=\{receivedAll\} lounge=\{lounge\} looked=\{looked\} stage=\{focused\?\.mine \? page\?\.tr : undefined\} awake=\{tab === 'mine' && !focused\} here=\{tab === 'mine'\} clear=\{[^}]+\} onCover=\{playCover\} onOpen=\{\(chapters, id, mine\) => setFocused\(\{ line: chapters, id, mine \}\)\}/);
    expect(read('MineCovers.tsx')).not.toMatch(/ChapterSheet/);
  });
  it('Focus opened from Mine goes on past a tiffin\'s last chapter to the next cover', () => {
    expect(read('App.tsx')).toMatch(/onBeyond=\{focused\.mine \? beyondMine : undefined\}/);
  });
  it('Focus\'s rail opens the tiffin\'s chapters, the one on stage marked, and a chapter opens along the tiffin', () => {
    const app = read('App.tsx');
    expect(app).toMatch(/onChapters=\{hasChapters\(many\) \? \(\) => setSheetOf\(true\) : undefined\}/);
    expect(app).toMatch(/onOpen=\{\(chapters, id\) => \{ setSheetOf\(false\); setFocused\(\{ line: chapters, id, mine: focused\?\.mine \}\); \}\}/);
    expect(read('Rail.tsx')).toMatch(/aria-label="Chapters" title="Chapters" onClick=\{onChapters\}/);
  });
  it('someone else\'s tiffin can be saved to Mine from its chapters; the ribbon fills once it is', () => {
    const sheet = read('ChapterSheet.tsx');
    expect(sheet).toMatch(/if \(tiffin\.own\) return null;/);
    expect(sheet).toMatch(/aria-label=\{saved \? 'Saved to Mine' : 'Save to Mine'\} aria-pressed=\{saved\}/);
  });
});

describe("Mine's count", () => {
  it('holds every tiffin of the person, not the first 60 (P2-20, audit 12-21: Mine stopped at 60 without a word)', async () => {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
    for (let i = 0; i < 75; i++) {
      raw.prepare('INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, ?, ?, ?, 1, 1)').run(`tr_${i}`, 'g_1', `k${i}`, `T${i}`);
      raw.prepare('INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(`pg_${i}`, `tr_${i}`, 'g_1', `P${i}`, i + 1, i + 1);
    }
    expect(await mineTiffins(db, 'g_1')).toHaveLength(75);
  });
  it('says which of them are spin-offs: a tiffin every page of which was made from another', async () => {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
    for (const [id, tr, from] of [['pg_a', 'tr_a', null], ['pg_b', 'tr_a', 'pg_a'], ['pg_c', 'tr_c', 'pg_a']] as const) {
      raw.prepare('INSERT OR IGNORE INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, ?, ?, ?, 1, 1)').run(tr, 'g_1', tr, tr);
      raw.prepare('INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at, remixed_from) VALUES (?, ?, ?, ?, 1, 1, ?)').run(id, tr, 'g_1', id, from);
    }
    expect(new Map((await mineTiffins(db, 'g_1')).map((c) => [c.tr, c.spun]))).toEqual(new Map([['tr_a', undefined], ['tr_c', true]]));
  });
});
