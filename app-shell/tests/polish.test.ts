import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { finishWith } from '../src/connector/mcp/send.js';
import { mcp } from '../src/connector/mcp.js';

import { PHONE, VIEWPORTS } from '../src/make/critic.js';
import { polishOf } from '../src/make/polish.js';
import { howPeopleRead } from '../src/make/kept.js';
import { publishPage } from '../src/page/bundle.js';
import { rememberPreview } from '../src/page/previewed.js';
import { d1 } from './d1.js';
import { floorPage, SAID } from './floor.js';

/*
 * The quiet return (owner 12-21): a connected agent's new page that the phone measured as slop goes back to that agent
 * once, with its frames, between tiffin and the agent; nothing is kept, counted or shown. Sent again, or sent with
 * keep_as_is, it is kept as it is. A person's own upload is never sent back, and with no look nothing is.
 */
const ORIGIN = 'https://staging.tiffin.club', T = 'a'.repeat(32);
const sha = (t: string): string => createHash('sha256').update(t).digest('hex');
const PHONE_AT = `${VIEWPORTS[0].name} front`;
const SHOT = '/9j/' + 'A'.repeat(40);

/** C-Side as the look reads it: the phone's steps answered with these outputs; the other screens do not answer. */
function eyes(o: Record<string, unknown>): Fetcher {
  const out = { ok: true, outputs: PHONE.names.map((n) => o[n] ?? null), errors: [] };
  return { fetch: async (_u: string, init: { body: string }) => {
    const loads = (JSON.parse(init.body) as { loads: { viewport: { width: number } }[] }).loads;
    if (loads[0]!.viewport.width !== 390) return Response.json({ outs: loads.map(() => ({ ok: false })) });
    return Response.json({ outs: [out, ...loads.slice(1).map(() => ({ ok: false }))] });
  } } as unknown as Fetcher;
}
/** A phone that saw the front stand still (the same frame at 1.5 s and 6 s) and measured `front`. */
const STILL = (front: unknown[] = []) => eyes({ p1: SHOT, p2: SHOT, p3: SHOT + 'B', p4: SHOT + 'C', frames: 5, front });
const MOVING = (front: unknown[] = []) => eyes({ p1: SHOT, p2: SHOT + 'M', p3: SHOT + 'B', p4: SHOT + 'C', frames: 5, front });

function bucket(): R2Bucket {
  const kept = new Map<string, unknown>();
  return { put: async (k: string, v: unknown) => { kept.set(k, v); return {}; }, get: async () => null, head: async () => null, delete: async (k: string | string[]) => { for (const x of [k].flat()) kept.delete(x); }, list: async () => ({ objects: [], truncated: false }) } as unknown as R2Bucket;
}

async function world(CSIDE: Fetcher) {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'p1@x', 'p1', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(sha(T), Date.now() + 3_600_000);
  const env = { DB: db, R2: bucket(), APP_ORIGIN: ORIGIN, CSIDE };
  let n = 0;
  const call = async (args: Record<string, unknown>) => {
    const full = { ...SAID, subject: 'Habits', ...args };
    // preview_page had played this page first (the same page goes through: src/page/previewed.ts).
    await rememberPreview(db, 'p1', full);
    return ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name: 'publish_page', arguments: full } }) }), env as never)).json()) as { result: { isError?: boolean; content: { type: string; text?: string; data?: string }[] } }).result;
  };
  const pages = (): number => (raw.prepare('SELECT COUNT(*) AS n FROM pages').get() as { n: number }).n;
  return { env, call, pages };
}

/** A page of words and boxes, as the slop pages were: no photograph, clip or drawn scene. */
const POSTER = floorPage('<p>오늘의 조각</p>');

describe('the quiet return (src/make/polish.ts)', () => {
  it('what is measured: a still page with no picture; a wall of words and Korean words cut, on the phone only; nothing with no look', () => {
    const at = PHONE_AT;
    expect(polishOf(POSTER, [], { still: true, defects: [] }).map((p) => p.code)).toEqual(['POSTER']);
    expect(polishOf(POSTER.replace('</p>', '<img src="a.jpg" alt=""></p>'), [], { still: true, defects: [] })).toEqual([]);
    expect(polishOf(POSTER, [{ name: 'shot.webp' }], { still: true, defects: [] })).toEqual([]);
    expect(polishOf(POSTER, [], { still: false, defects: [] })).toEqual([]);
    const wall = { kind: 'TEXT_WALL', selector: 'body', px: '517 characters of words on one screen', css: '', at };
    const cut = { kind: 'WORD_BROKEN', selector: 'p.lede', px: '2 Korean words cut over two lines: 방문자가, 않습니다', css: 'word-break:normal', at };
    expect(polishOf(POSTER, [], { still: false, defects: [wall, cut] }).map((p) => [p.code, p.says])).toEqual([
      ['TEXT_WALL', expect.stringContaining('517 characters of words')],
      ['WORD_BROKEN', expect.stringMatching(/방문자가, 않습니다 \(at p\.lede\): set word-break: keep-all/)],
    ]);
    // A tablet holds more words than a phone: only the phone's screen is held to it.
    expect(polishOf(POSTER, [], { still: false, defects: [{ ...wall, at: 'iPad front' }] })).toEqual([]);
    expect(polishOf(POSTER, [], null)).toEqual([]);
  });

  it('asks to take away what says nothing, never the facts or the story (owner 12-22)', () => {
    const said = howPeopleRead();
    expect(said).toMatch(/Something learned:[^\n]*source/);
    expect(said).not.toMatch(/too much, not too little|screens of scrolling go unread|the second colour, the paragraph\./);
    expect(said).toMatch(/The facts and their sources stay/);
  });

  it('a connected agent\'s new page is sent back once, with its frames, not as an error, and nothing is kept', async () => {
    const w = await world(STILL());
    const back = await w.call({ title: 'Morning radio', html: POSTER });
    expect(back.isError).toBeUndefined();
    expect(back.content[0]!.text).toMatch(/^Not kept yet\./);
    expect(back.content[0]!.text).toContain('- POSTER: on the phone it stood still');
    // What people read, then less: the lens and taking away, never a recipe to add (owner 12-21).
    expect(back.content[0]!.text).toContain(howPeopleRead());
    expect(back.content[0]!.text).not.toMatch(/let it move|fewer words|Bring the subject in/);
    expect(back.content[0]!.text).toContain('keep_as_is');
    expect(back.content.filter((c) => c.type === 'image').map((c) => c.data)).toEqual([SHOT, SHOT + 'C']);
    expect(w.pages()).toBe(0);
    // Sent again (the same title in the same tiffin), it is kept as it is.
    const kept = await w.call({ title: 'Morning radio', html: POSTER.replace('</body>', '<!-- again --></body>') });
    expect(kept.isError).toBeUndefined();
    expect(kept.content[0]!.text).toMatch(/pg_[a-z0-9]+/);
    expect(w.pages()).toBe(1);
  });

  it('an upload whose then is sent back tells curl the page is not up, and where to see it', async () => {
    const w = await world(STILL());
    const env = w.env as never;
    const got = await finishWith(env)('p1', { tool: 'publish_page', args: { ...SAID, subject: 'Habits', title: 'Morning radio', html: POSTER }, by: 'app:Claude' } as never);
    expect(got.ok).toBe(false);
    expect(got.said).toMatch(/^Not kept yet\.[\s\S]*at its end: Those pictures are not in this answer: preview_page with the same upload_id/);
    expect(w.pages()).toBe(0);
    // Sent again, it is up.
    expect((await finishWith(env)('p1', { tool: 'publish_page', args: { ...SAID, subject: 'Habits', title: 'Morning radio', html: POSTER }, by: 'app:Claude' } as never)).ok).toBe(true);
    expect(w.pages()).toBe(1);
  });

  it('keep_as_is keeps it the first time; a page with a picture, or that moves and reads well, is never sent back', async () => {
    for (const [eye, args] of [
      [STILL(), { title: 'Index card', html: POSTER, keep_as_is: 'an index card, meant to be still' }],
      [STILL(), { title: 'Photo', html: POSTER.replace('</p>', '<canvas width="390" height="400"></canvas></p>') }],
      [MOVING(), { title: 'Moves', html: POSTER }],
    ] as const) {
      const w = await world(eye);
      const said = await w.call(args);
      expect(said.content[0]!.text, args.title).toMatch(/pg_[a-z0-9]+/);
      expect(w.pages(), args.title).toBe(1);
    }
  });

  // Owner 12-25: a page that keeps an empty strip for the app's rail. One off centre on purpose is kept, with a line why.
  it('a page beside an empty strip is sent back once, with where and how, and kept with keep_as_is', async () => {
    const strip = [{ kind: 'LEANS_LEFT', selector: 'div.app', px: '72px empty down the right side, 14px at the left: all of it ends at x 318', css: 'padding-right:72px' }];
    const w = await world(MOVING(strip)), text = (await w.call({ title: 'Night shift', html: POSTER })).content[0]!.text!;
    expect(text).toMatch(/^Not kept yet\.[\s\S]*- LEANS_LEFT: on the phone the page stood to the left, with 72px empty down the right side[^\n]*\(at div\.app\): give the right side the room the left has[^\n]*keep it/);
    expect(text).toMatch(/- phone, iPhone 16 front: LEANS_LEFT at div\.app/);
    expect(w.pages()).toBe(0);
    const meant = await world(MOVING(strip));
    expect((await meant.call({ title: 'Night shift', html: POSTER, keep_as_is: 'the margin is the composition' })).content[0]!.text).toMatch(/pg_[a-z0-9]+/);
    expect(meant.pages()).toBe(1);
  });

  it('what the phone measured of the words sends it back too, and says where', async () => {
    const w = await world(MOVING([{ kind: 'WORD_BROKEN', selector: 'p', px: '4 Korean words cut over two lines: 기록이, 산책로가, 하는', css: '' }, { kind: 'TEXT_WALL', selector: 'body', px: '423 characters of words on one screen', css: '' }]));
    const text = (await w.call({ title: 'Daily pieces', html: POSTER })).content[0]!.text!;
    expect(text).toContain('- TEXT_WALL: one phone screen held 423 characters of words: a wall of text');
    expect(text).toContain('- WORD_BROKEN: 4 Korean words cut over two lines: 기록이, 산책로가, 하는');
  });

  it('a person\'s own upload is never sent back', async () => {
    const w = await world(STILL());
    const [out, status] = await publishPage(w.env as never, 'p1', { subject: 'Habits', title: 'Mine', html: POSTER }, fetch, 'person');
    expect([status, 'error' in out]).toEqual([200, false]);
    expect(w.pages()).toBe(1);
  });
});
