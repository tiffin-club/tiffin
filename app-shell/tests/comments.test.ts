import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { comments } from '../src/marks/comments.js';
import { account } from '../src/account/auth.js';
import { stores } from '../src/store/routes.js';
import { d1 } from './d1.js';

const ORIGIN = 'https://staging.tiffin.club';
async function signedIn(db: D1Database): Promise<string> {
  const env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' }, jar = new Map<string, string>();
  for (const [path, body] of [['/api/me'], ['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]] as const) {
    const r = (await account(new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body ? { body: JSON.stringify(body) } : {}) }), env))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
  }
  return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
}
const ask = (db: D1Database, method: string, path: string, cookie: string | null, body?: unknown) => comments(new Request(ORIGIN + path, {
  method, headers: { 'x-tiffin': '1', ...(cookie ? { cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}),
}), { DB: db });
type Row = { id: string; name: string; text: string; mine: boolean; replies: { id: string; text: string; mine: boolean }[] };
const read = async (db: D1Database, page: string, cookie: string | null) => (await (await ask(db, 'GET', '/api/comments?page=' + page, cookie))!.json()) as { count: number; items: Row[] };

// Owner 12-11: "라운지는 댓글 만들어야". Campsite's grammar: comments, replies folded under them, your own can go.
describe('comments on a Lounge page', () => {
  it('anyone reads; only someone signed in writes; a reply goes under its comment', async () => {
    const { db } = d1(), sid = await signedIn(db);
    expect((await ask(db, 'POST', '/api/comment', null, { page: 'weather', text: 'hi' }))!.status).toBe(401);
    expect((await ask(db, 'POST', '/api/comment', sid, { page: 'weather', text: ' Warm today ' }))!.status).toBe(200);
    const first = (await read(db, 'weather', null)).items[0]!;
    expect(first.text).toBe('Warm today');
    expect(first.mine).toBe(false);
    await ask(db, 'POST', '/api/comment', sid, { page: 'weather', text: 'Agreed', replyTo: first.id });
    const list = await read(db, 'weather', sid);
    expect(list.count).toBe(2);
    expect(list.items).toHaveLength(1);
    expect(list.items[0]!.mine).toBe(true);
    expect(list.items[0]!.replies.map((r) => r.text)).toEqual(['Agreed']);
  });

  it('a reply says whom it answers where that is another reply, and only one under the same comment', async () => {
    const { db, raw } = d1(), sid = await signedIn(db);
    raw.prepare("UPDATE people SET name = 'Ada Lovelace'").run();
    for (const text of ['One', 'Two']) await ask(db, 'POST', '/api/comment', sid, { page: 'weather', text });
    const [one, two] = (await read(db, 'weather', null)).items.sort((a, b) => a.text.localeCompare(b.text)), replies = async () => (await read(db, 'weather', null)).items.find((c) => c.id === one!.id)!.replies as unknown as { id: string; text: string; to?: string }[];
    await ask(db, 'POST', '/api/comment', sid, { page: 'weather', text: 'To one', replyTo: one!.id });
    const first = (await replies())[0]!; expect(first.to).toBeUndefined();
    expect((await ask(db, 'POST', '/api/comment', sid, { page: 'weather', text: 'To it', replyTo: one!.id, to: first.id }))!.status).toBe(200);
    expect((await replies()).find((r) => r.text === 'To it')!.to).toBe('Ada');
    expect((await ask(db, 'POST', '/api/comment', sid, { page: 'weather', text: 'x', replyTo: two!.id, to: first.id }))!.status).toBe(404);
    await comments(new Request(`${ORIGIN}/api/comment?id=${first.id}`, { method: 'DELETE', headers: { 'x-tiffin': '1', cookie: sid } }), { DB: db });
    expect((await replies())[0]!.to).toBeUndefined();
  });

  it('shows a first name only, never the email', async () => {
    const { db, raw } = d1(), sid = await signedIn(db);
    raw.prepare("UPDATE people SET name = 'Ada Lovelace'").run();
    await ask(db, 'POST', '/api/comment', sid, { page: 'weather', text: 'hello' });
    const body = JSON.stringify(await read(db, 'weather', null));
    expect(body).toContain('"name":"Ada"');
    expect(body).not.toMatch(/Lovelace|@/);
  });

  it('refuses an empty or oversized text, a page tiffin cannot name, an upload tiffin does not hold, and a reply to a reply or to another page', async () => {
    const { db } = d1(), sid = await signedIn(db);
    expect((await ask(db, 'POST', '/api/comment', sid, { page: 'weather', text: '   ' }))!.status).toBe(400);
    expect((await ask(db, 'POST', '/api/comment', sid, { page: 'weather', text: 'x'.repeat(501) }))!.status).toBe(200);
    expect((await read(db, 'weather', null)).items[0]!.text).toHaveLength(500);
    expect((await ask(db, 'POST', '/api/comment', sid, { page: '../x', text: 'hi' }))!.status).toBe(400);
    expect((await ask(db, 'POST', '/api/comment', sid, { page: 'pg_602o726k620l1e6g5p', text: 'hi' }))!.status).toBe(404);
    const top = (await read(db, 'weather', null)).items[0]!;
    await ask(db, 'POST', '/api/comment', sid, { page: 'weather', text: 'r', replyTo: top.id });
    const reply = (await read(db, 'weather', null)).items[0]!.replies[0]!;
    expect((await ask(db, 'POST', '/api/comment', sid, { page: 'weather', text: 'rr', replyTo: reply.id }))!.status).toBe(404);
    expect((await ask(db, 'POST', '/api/comment', sid, { page: 't-yarn-a', text: 'x', replyTo: top.id }))!.status).toBe(404);
  });

  it('a person removes their own, with its replies, and no one else\'s', async () => {
    const { db, raw } = d1(), a = await signedIn(db);
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_2', 'b@x.example', 'B', '', 1)").run();
    raw.prepare("INSERT INTO comments (id, page_id, person_id, parent_id, text, at) VALUES ('c2', 'weather', 'g_2', NULL, 'theirs', 1)").run();
    await ask(db, 'POST', '/api/comment', a, { page: 'weather', text: 'mine' });
    const mine = (await read(db, 'weather', a)).items.find((c) => c.mine)!;
    await ask(db, 'POST', '/api/comment', a, { page: 'weather', text: 'reply', replyTo: 'c2' });
    expect((await ask(db, 'DELETE', '/api/comment?id=c2', a))!.status).toBe(403);
    expect((await ask(db, 'DELETE', '/api/comment?id=' + mine.id, null))!.status).toBe(401);
    expect((await ask(db, 'DELETE', '/api/comment?id=' + mine.id, a))!.status).toBe(200);
    expect((await read(db, 'weather', a)).items.map((c) => c.text)).toEqual(['theirs']);
    const theirs = (await read(db, 'weather', a)).items[0]!;
    raw.prepare("DELETE FROM comments WHERE parent_id = 'c2'").run();
    await ask(db, 'POST', '/api/comment', a, { page: 'weather', text: 'again', replyTo: 'c2' });
    const reply = (await read(db, 'weather', a)).items[0]!.replies[0]!;
    expect(theirs.mine).toBe(false);
    expect((await ask(db, 'DELETE', '/api/comment?id=' + reply.id, a))!.status).toBe(200);
  });

  it('a thumb up or down on a comment: one per person, switched or taken back, counted as likes', async () => {
    const { db, raw } = d1(), a = await signedIn(db);
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_2', 'b@x.example', 'B', '', 1)").run();
    await ask(db, 'POST', '/api/comment', a, { page: 'weather', text: 'hi' });
    const id = (await read(db, 'weather', a)).items[0]!.id;
    raw.prepare("INSERT INTO comment_votes (comment_id, person_id, vote) VALUES (?, 'g_2', 'up')").run(id);
    expect((await ask(db, 'POST', '/api/comment/vote', null, { id, vote: 'up' }))!.status).toBe(401);
    const up = (await (await ask(db, 'POST', '/api/comment/vote', a, { id, vote: 'up' }))!.json()) as { items: { likes: number; liked: boolean; disliked: boolean }[] };
    expect(up.items[0]).toMatchObject({ likes: 2, liked: true, disliked: false });
    const down = (await (await ask(db, 'POST', '/api/comment/vote', a, { id, vote: 'down' }))!.json()) as typeof up;
    expect(down.items[0]).toMatchObject({ likes: 1, liked: false, disliked: true });
    const none = (await (await ask(db, 'POST', '/api/comment/vote', a, { id, vote: 'none' }))!.json()) as typeof up;
    expect(none.items[0]).toMatchObject({ likes: 1, liked: false, disliked: false });
    expect(((await read(db, 'weather', null)).items[0] as unknown as { liked: boolean }).liked).toBe(false);
    expect((await ask(db, 'POST', '/api/comment/vote', a, { id: 'nope', vote: 'up' }))!.status).toBe(404);
    await ask(db, 'DELETE', '/api/comment?id=' + id, a);
    expect(raw.prepare('SELECT COUNT(*) AS n FROM comment_votes').get()).toEqual({ n: 0 });
  });

  it('the maker of a store tiffin hearts a comment under it and may remove any; others may not', async () => {
    const { db, raw } = d1(), a = await signedIn(db);
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_2', 'b@x.example', 'B', '', 1)").run();
    raw.prepare("INSERT INTO tiffins (id, origin, name, made_by, verified, data, made_at) VALUES ('yarn-a', 'https://yarn-a.example', 'Yarn', 'g_2', 0, '{}', 1)").run();
    raw.prepare("INSERT INTO comments (id, page_id, person_id, parent_id, text, at) VALUES ('c1', 't-yarn-a', 'g_2', NULL, 'from the maker', 1), ('c2', 't-yarn-a', 'g_2', 'c1', 'reply', 2)").run();
    await ask(db, 'POST', '/api/comment', a, { page: 't-yarn-a', text: 'lovely yarn' });
    const mine = (await read(db, 't-yarn-a', a)).items.find((c) => c.text === 'lovely yarn')!;
    expect((await ask(db, 'POST', '/api/comment/heart', a, { id: mine.id, on: true }))!.status).toBe(403);
    expect((await ask(db, 'DELETE', '/api/comment?id=c1', a))!.status).toBe(403);
    // The asker becomes the tiffin's maker.
    raw.prepare("UPDATE tiffins SET made_by = (SELECT person_id FROM comments WHERE id = ?) WHERE id = 'yarn-a'").run(mine.id);
    const hearted = (await (await ask(db, 'POST', '/api/comment/heart', a, { id: mine.id, on: true }))!.json()) as { owner: boolean; items: { id: string; hearted: boolean; maker: boolean }[] };
    expect(hearted.owner).toBe(true);
    expect(hearted.items.find((c) => c.id === mine.id)).toMatchObject({ hearted: true, maker: true });
    expect((await ask(db, 'POST', '/api/comment/heart', a, { id: 'c2', on: true }))!.status).toBe(404);
    expect((await ask(db, 'DELETE', '/api/comment?id=c1', a))!.status).toBe(200);
    expect((await read(db, 't-yarn-a', null)).items.map((c) => c.text)).toEqual(['lovely yarn']);
    expect(((await read(db, 't-yarn-a', null)) as unknown as { owner: boolean }).owner).toBe(false);
  });

  it('a report of a comment stays, once per person, and not on your own words', async () => {
    const { db, raw } = d1(), a = await signedIn(db);
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_2', 'b@x.example', 'B', '', 1)").run();
    raw.prepare("INSERT INTO comments (id, page_id, person_id, parent_id, text, at) VALUES ('c1', 'weather', 'g_2', NULL, 'rude', 1)").run();
    await ask(db, 'POST', '/api/comment', a, { page: 'weather', text: 'mine' });
    const mine = (await read(db, 'weather', a)).items.find((c) => c.mine)!;
    expect((await ask(db, 'POST', '/api/comment/report', null, { id: 'c1' }))!.status).toBe(401);
    expect((await ask(db, 'POST', '/api/comment/report', a, { id: mine.id }))!.status).toBe(400);
    expect((await ask(db, 'POST', '/api/comment/report', a, { id: 'nope' }))!.status).toBe(404);
    await ask(db, 'POST', '/api/comment/report', a, { id: 'c1' });
    await ask(db, 'POST', '/api/comment/report', a, { id: 'c1' });
    expect(raw.prepare('SELECT COUNT(*) AS n FROM comment_reports').get()).toEqual({ n: 1 });
    expect(((await read(db, 'weather', a)).items as unknown as { id: string; reported: boolean }[]).find((c) => c.id === 'c1')!.reported).toBe(true);
    expect(((await read(db, 'weather', null)).items as unknown as { id: string; reported: boolean }[]).find((c) => c.id === 'c1')!.reported).toBe(false);
  });

  it('the feed carries each page\'s comment count', async () => {
    const { db } = d1(), a = await signedIn(db);
    await ask(db, 'POST', '/api/comment', a, { page: 'weather', text: 'one' });
    const top = (await read(db, 'weather', a)).items[0]!;
    await ask(db, 'POST', '/api/comment', a, { page: 'weather', text: 'two', replyTo: top.id });
    const house = [{ id: 'weather', title: 'Seoul', tiffin: 'Weather', color: '#000', likes: 0 }];
    const pages = ((await (await stores(new Request(ORIGIN + '/api/feed', { headers: { cookie: a } }), { DB: db }, house))!.json()) as { pages: { comments: number }[] }).pages;
    expect(pages[0]!.comments).toBe(2);
  });

  // Owner 12-22: every work in the Lounge is an upload (pg_…), and none of them could be talked about.
  describe('an uploaded work', () => {
    const PG = 'pg_602o726k620l1e6g5p';
    const upload = (raw: ReturnType<typeof d1>['raw'], by: string, lounge: number | null) => {
      raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', ?, 'robot', 'Robot', 1, 1)").run(by);
      raw.prepare('INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at, lounge_at) VALUES (?, ?, ?, ?, 1, 1, ?)').run(PG, 'tr_1', by, 'Robot', lounge);
    };
    const other = (raw: ReturnType<typeof d1>['raw']) => raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_2', 'b@x.example', 'B', '', 1)").run();

    it('is talked about while it is in the Lounge, by anyone signed in, and its maker is marked', async () => {
      const { db, raw } = d1(), a = await signedIn(db); other(raw); upload(raw, 'g_2', 10);
      raw.prepare("INSERT INTO comments (id, page_id, person_id, parent_id, text, at) VALUES ('c1', ?, 'g_2', NULL, 'from its maker', 1)").run(PG);
      expect((await ask(db, 'POST', '/api/comment', a, { page: PG, text: 'It follows my hand' }))!.status).toBe(200);
      const list = await read(db, PG, null) as unknown as { count: number; items: { text: string; maker: boolean }[] };
      expect(list.count).toBe(2);
      expect(list.items.map((c) => [c.text, c.maker])).toEqual([['from its maker', true], ['It follows my hand', false]]);
    });

    it('its maker hearts a comment under it and may remove any', async () => {
      const { db, raw } = d1(), a = await signedIn(db); other(raw);
      upload(raw, (raw.prepare("SELECT id FROM people WHERE id != 'g_2'").get() as { id: string }).id, 10);
      raw.prepare("INSERT INTO comments (id, page_id, person_id, parent_id, text, at) VALUES ('c1', ?, 'g_2', NULL, 'hi', 1)").run(PG);
      const hearted = (await (await ask(db, 'POST', '/api/comment/heart', a, { id: 'c1', on: true }))!.json()) as { owner: boolean; items: { hearted: boolean }[] };
      expect(hearted).toMatchObject({ owner: true, items: [{ hearted: true }] });
      expect((await ask(db, 'DELETE', '/api/comment?id=c1', a))!.status).toBe(200);
      expect((await read(db, PG, a)).count).toBe(0);
    });

    it('out of the Lounge, hidden, stopped or in the Trash, its talk is shut to all; one\'s own words can still go', async () => {
      for (const shut of ['lounge_at = NULL', 'hidden_at = 5', 'disabled_at = 5', 'deleted_at = 5']) {
        const { db, raw } = d1(), a = await signedIn(db); other(raw); upload(raw, 'g_2', 10);
        raw.prepare("INSERT INTO comments (id, page_id, person_id, parent_id, text, at) VALUES ('c1', ?, 'g_2', NULL, 'theirs', 1)").run(PG);
        await ask(db, 'POST', '/api/comment', a, { page: PG, text: 'mine' });
        const mine = (await read(db, PG, a)).items.find((c) => c.mine)!.id;
        raw.prepare(`UPDATE pages SET ${shut}`).run();
        expect((await ask(db, 'GET', '/api/comments?page=' + PG, a))!.status, shut).toBe(404);
        expect((await ask(db, 'POST', '/api/comment', a, { page: PG, text: 'x' }))!.status, shut).toBe(404);
        for (const [path, body] of [['vote', { id: 'c1', vote: 'up' }], ['report', { id: 'c1' }], ['heart', { id: 'c1', on: true }]] as const) expect((await ask(db, 'POST', '/api/comment/' + path, a, body))!.status, shut + path).toBe(404);
        const gone = (await ask(db, 'DELETE', '/api/comment?id=' + mine, a))!;
        expect(await gone.json(), shut).toEqual({ count: 0, owner: false, items: [] });
        expect(raw.prepare('SELECT id FROM comments').all().map((r) => ({ ...r as object }))).toEqual([{ id: 'c1' }]);
      }
    });
  });

});

// Owner 12-11, on a real iPhone: signed out, the field raised a keyboard with a "?" for a face and a home bar's room under it.
describe('the comment field, signed out and over the keys', () => {
  const src = readFileSync(new URL('../web/src/Comments.tsx', import.meta.url), 'utf8');
  it('signed out, the field is read-only and a tap on it goes to signing in; the face is not a "?"', () => {
    expect(src).toMatch(/readOnly=\{!me\}/);
    expect(src).toMatch(/onClick=\{\(\) => \{ if \(!me\) onNeedSignIn\(\); \}\}/);
    expect(src).not.toContain("'?'");
  });
  it('over the keys the field keeps no room for the home bar', () => {
    expect(src).toMatch(/dataset\.keys/);
    expect(readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8')).toMatch(/\.comments\[data-keys\] \.c-compose \{ padding-bottom: 12px; \}/);
  });
});
