import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { parseHTML } from 'linkedom';
import { afterAll, describe, expect, it } from 'vitest';
import { COVER_NAME } from '../src/page/covers.js';
import { DARK_NAME } from '../src/page/shots.js';
import { FRONTS_A_DAY, shootFront } from '../src/tongue/front.js';
import { frontAt, FRONT_ASKED_MS, inTongue, isFront, LAID, wordsFor, type FrontMsg, type WordsEnv } from '../src/tongue/keep.js';
import { follow, translationsOf } from '../src/tongue/sent.js';
import { handle } from '../src/worker.js';
import { shotFor } from '../web/src/badge.js';
import { sentTo } from './box.js';
import { NOW, world as words } from './tongue-world.js';

/*
 * A link opened in English showed the work's first screen in Korean until the work had drawn: the picture that stands in its
 * place was shot with the words its maker wrote. Where a work has words in a tongue, its first screen is kept in it too.
 */
const ORIGIN = 'https://staging.tiffin.club', A = 'pg_aaaaaaaaaaaa', SHELL = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const shot = (of: string): string => '/9j/' + of.repeat(8000), EN = { '해녀의 한 숨': 'One Breath', '다시 시작': 'Start again', '남은 숨': 'Breath left' };
/** Works in a store that serves files, and a box that shoots what it is sent. */
function world(o: { answer?: () => Response | Promise<Response>; cover?: string | null } = {}) {
  const asked: string[] = [], w = words({ TRANSLATES: undefined, VAULT_SECRET: btoa('x'.repeat(32)) } as never), kept = w.kept as Map<string, unknown>;
  const at = { answer: o.answer ?? ((): Response => Response.json({ outs: [{ ok: true, outputs: [null, shot('E'), null, shot('E')] }] })) };
  const bytes = (k: string): Uint8Array<ArrayBuffer> => { const v = kept.get(k); return typeof v === 'string' ? new Uint8Array(new TextEncoder().encode(v)) : v as Uint8Array<ArrayBuffer>; };
  const get = w.env.R2!.get.bind(w.env.R2!) as (k: string) => Promise<object | null>;
  Object.assign(w.env.R2!, { head: async (k: string) => (kept.has(k) ? { size: bytes(k).length } : null), get: async (k: string) => { const got = await get(k); return got && { ...got, size: bytes(k).length, body: new Response(bytes(k)).body }; } });
  const env = { ...w.env, APP_ORIGIN: ORIGIN, ASSETS: { fetch: async () => new Response(SHELL, { headers: { 'content-type': 'text/html' } }) },
    CSIDE: { fetch: async (_u: string, i: RequestInit) => { asked.push((await sentTo(i)).loads[0]!.html!); return at.answer(); } } } as unknown as WordsEnv & { DB: D1Database };
  w.page(A, { lounge: true }); w.raw.prepare('UPDATE pages SET cover = ? WHERE id = ?').run(o.cover === undefined ? COVER_NAME : o.cover, A); kept.set(`pages/${A}/assets/${COVER_NAME}`, 'as written');
  const row = { id: A, made_by: 'p1', lounge_at: 5, link_gen: 1 }, front = () => (JSON.parse(w.row(A)!.made) as { en?: { shot?: number } }).en?.shot;
  const ask = (path: string, accept = ''): Promise<Response> => handle(new Request(ORIGIN + path, { headers: { 'accept-language': accept } }), env as never);
  return { ...w, env, kept, asked, at, front, ask, fronts: () => (w.sent as unknown[]).filter(isFront) as FrontMsg[],
    open: (to: 'en' | 'ja' = 'en', now = NOW) => wordsFor(env, row, null, null, to, now), file: async (q = '', name: string = COVER_NAME) => (await (await ask(`/play/${A}/assets/${name}${q}`)).text()).slice(0, 10) };
}
type Page = { setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;
afterAll(async () => { await browser?.close(); });
/** One whose words in English were sent, and its picture shot. */
async function pictured(o: Parameters<typeof world>[0] = {}) { const w = world(o); await follow(w.env, A, { en: EN }, NOW); await shootFront(w.env, A, 'en', NOW); return w; }

describe('a work\'s first screen in a tongue it has words in', () => {
  it('is shot as the words are sent, with them over the work\'s own, and kept beside them', async () => {
    const w = world(); await follow(w.env, A, { en: EN }, NOW);
    expect(w.fronts()).toEqual([{ front: A, to: 'en' }]);
    expect(await shootFront(w.env, A, 'en', NOW)).toBe('shot');
    expect(w.asked).toHaveLength(1); expect(w.asked[0]).toContain('"다시 시작":"Start again"'); expect(w.asked[0]).toContain('--tf-safe-top');
    expect([w.front(), w.kept.has(frontAt(A, 'en'))]).toEqual([LAID, true]);
    // Asked again by whoever was waiting, it is not shot again; and it is no tongue of its own.
    expect(await shootFront(w.env, A, 'en', NOW)).toBe('idle'); expect(w.asked).toHaveLength(1);
    expect(Object.keys((await translationsOf(w.env, A))!.tongues)).toEqual(['en']);
  });

  it.skipIf(!browser)('is of the page as the box plays it, with the words on the screen', { timeout: 30_000 }, async () => {
    const w = await pictured(), page = await browser!.newPage();
    try { await page.setContent(w.asked[0]!); expect(await page.evaluate('document.body.innerText.trim().split(/\\n+/)')).toEqual(['One Breath', 'Start again', 'LISTEN']); } finally { await page.close(); }
  });

  it('is what that tongue\'s readers are shown, in the Lounge and by its file, and nobody else', async () => {
    const w = await pictured(), p = { id: A, title: '해녀의 한 숨', cover: `/play/${A}/assets/${COVER_NAME}` };
    const cover = async (to: 'en' | 'ja' | null, x: object = {}) => (await inTongue(w.env.DB, [{ ...p, ...x }], to))[0]!.cover;
    expect([await cover('en'), await cover('ja'), await cover(null), await cover('en', { cover: '/play/x/assets/mine.jpg' }), await cover('en', { key: 'k' })]).toEqual([p.cover + '?hl=en', p.cover, p.cover, '/play/x/assets/mine.jpg', p.cover]);
    expect([await w.file(), await w.file('?hl=ja'), await w.file('?hl=nothing')]).toEqual(['as written', 'as written', 'as written']);
    expect(await w.file('?hl=en')).not.toBe('as written');
    const feed = await (await w.ask('/api/feed?tab=lounge&hl=en')).json() as { pages: { id: string; cover: string }[] };
    expect(feed.pages.find((x) => x.id === A)!.cover).toBe(p.cover + '?hl=en');
  });

  it('is what a link opens on, with its name, before the app is there; what a site reads of the link stays as it was written', async () => {
    const w = await pictured(), en = await (await w.ask('/?p=' + A, 'en-US,en')).text(), ko = await (await w.ask('/?p=' + A, 'ko-KR,ko')).text();
    expect(en).toMatch(new RegExp(`rel="preload" as="image" href="[^"]*/${COVER_NAME}\\?hl=en" media="[^"]*light\\)"`)); expect(en).toContain(`#opening { display: grid; background: #000 url("${ORIGIN}/play/${A}/assets/${COVER_NAME}?hl=en")`);
    expect([/<title>(.*?)<\/title>/.exec(en)![1], /<title>(.*?)<\/title>/.exec(ko)![1]]).toEqual(['One Breath · tiffin', '해녀의 한 숨 · tiffin']);
    expect([en, ko].map((h) => /property="og:title" content="(.*?)"/.exec(h)![1])).toEqual(['해녀의 한 숨', '해녀의 한 숨']);
    expect(ko).not.toContain('hl='); expect(ko).not.toContain('data-written');
    // One who has every work played as it was written sees that front: told before the first paint.
    expect(en).toContain(`html[data-written][data-arrive='page'] #opening { background-image: url("${ORIGIN}/play/${A}/assets/${COVER_NAME}"); }`);
    const run = (kept: Record<string, string>): { written: boolean; asked: string[] } => {
      const { document } = parseHTML('<!doctype html><html lang="ko"><head><meta name="theme-color" content=""></head></html>'), asked: string[] = [];
      new Function('document', 'localStorage', 'matchMedia', 'location', 'Image', readFileSync(new URL('../web/public/look.js', import.meta.url), 'utf8'))(document, { getItem: (k: string) => kept[k] ?? null }, () => ({ matches: false }), { search: '' }, class { set src(s: string) { asked.push(s); } });
      return { written: document.documentElement.hasAttribute('data-written'), asked };
    };
    expect([run({}).written, run({ 'tiffin.as-written': '1' }).written]).toEqual([false, true]);
    const front = `/play/${A}/assets/${COVER_NAME}?hl=en`;
    expect(run({ 'tiffin.ground': '#101010', 'tiffin.lounge': '1', 'tiffin.front': front }).asked).toEqual([front]);
  });

  it('is asked for by the first who opens the work in that tongue, once for everyone who does meanwhile', async () => {
    const w = world(); await follow(w.env, A, { en: EN }, NOW); w.sent.length = 0; w.raw.prepare('DELETE FROM held').run();
    await Promise.all(Array.from({ length: 5 }, () => w.open())); await w.open('ja');
    expect(w.fronts()).toEqual([{ front: A, to: 'en' }]);
    // The queue had it, and no picture came of it.
    await w.open('en', NOW + FRONT_ASKED_MS + 1); expect(w.fronts()).toHaveLength(2);
    await shootFront(w.env, A, 'en', NOW); await w.open('en', NOW + 3 * FRONT_ASKED_MS); expect(w.fronts()).toHaveLength(2);
  });

  it('is shot anew for words sent anew and for a work that changed, and until then the picture is the work\'s own', async () => {
    const w = await pictured(), cover = async () => (await inTongue(w.env.DB, [{ id: A, title: 'x', cover: '/' + COVER_NAME }], 'en'))[0]!.cover;
    expect(await cover()).toBe(`/${COVER_NAME}?hl=en`); w.sent.length = 0;
    await follow(w.env, A, { en: { '다시 시작': 'Again' } }, NOW + 1);
    expect([await cover(), w.kept.has(frontAt(A, 'en')), w.fronts().length]).toEqual([`/${COVER_NAME}`, false, 1]);
    await shootFront(w.env, A, 'en', NOW + 1); expect(w.asked[1]).toContain('"다시 시작":"Again"'); expect(await cover()).toBe(`/${COVER_NAME}?hl=en`);
    w.version(A, 2); expect(await cover()).toBe(`/${COVER_NAME}`);
    await follow(w.env, A, {}, NOW + 2); expect([await cover(), w.fronts().length]).toEqual([`/${COVER_NAME}`, 2]);
    // A tongue taken off takes its picture with it.
    await shootFront(w.env, A, 'en', NOW + 2); expect(await cover()).toBe(`/${COVER_NAME}?hl=en`);
    await follow(w.env, A, { en: null }, NOW + 3); expect([await cover(), w.kept.has(frontAt(A, 'en')), w.fronts().length]).toEqual([`/${COVER_NAME}`, false, 2]);
  });

  it('is shot again, once, where the words were laid over the work another way then, and stands until that is there', async () => {
    const w = await pictured(), before = (n: number): void => { w.raw.prepare("UPDATE page_words SET made = json_set(made, '$.en.shot', ?) WHERE page_id = ?").run(n, A); }, cover = async () => (await inTongue(w.env.DB, [{ id: A, title: 'x', cover: '/' + COVER_NAME }], 'en'))[0]!.cover;
    before(1); w.sent.length = 0; w.raw.prepare('DELETE FROM held').run(); await Promise.all([w.open(), w.open()]);
    expect([await cover(), w.fronts()]).toEqual([`/${COVER_NAME}?hl=en`, [{ front: A, to: 'en' }]]);
    expect([await shootFront(w.env, A, 'en', NOW + 1), w.front(), w.asked.length]).toEqual(['shot', LAID, 2]);
    await w.open('en', NOW + 3 * FRONT_ASKED_MS); expect([w.fronts().length, await shootFront(w.env, A, 'en', NOW + 2)]).toEqual([1, 'idle']);
    // One that does not come out this time leaves the one there was, and is not tried for ever.
    before(1); w.at.answer = () => { throw new Error('The operation was aborted due to timeout'); };
    expect([await shootFront(w.env, A, 'en', NOW + 3), w.front(), await cover(), w.kept.has(frontAt(A, 'en'))]).toEqual(['none', LAID, `/${COVER_NAME}?hl=en`, true]);
    // Where there was none to keep there is none now.
    before(0); expect([await shootFront(w.env, A, 'en', NOW + 4), w.asked.length]).toEqual(['idle', 3]);
  });

  it('is not kept where the words changed as it was shot', async () => {
    const w = world(); await follow(w.env, A, { en: EN }, NOW);
    const answer = w.at.answer; w.at.answer = async () => { await follow(w.env, A, { en: { '다시 시작': 'Again' } }, NOW + 1); return answer(); };
    expect(await shootFront(w.env, A, 'en', NOW)).toBe('idle');
    expect([w.front(), w.kept.has(frontAt(A, 'en'))]).toEqual([undefined, false]);
  });

  it('is none for a picture its maker chose, and none where the page never draws; a box that is down is asked again', async () => {
    const own = await pictured({ cover: 'mine.jpg' }); expect([own.asked.length, own.front()]).toEqual([0, 0]);
    own.sent.length = 0; own.raw.prepare('DELETE FROM held').run(); await own.open(); expect(own.fronts()).toEqual([]);
    const never = await pictured({ answer: () => { throw new Error('The operation was aborted due to timeout'); } }); expect([never.front(), never.kept.has(frontAt(A, 'en'))]).toEqual([0, false]);
    const down = world({ answer: () => new Response('starting', { status: 503 }) }); await follow(down.env, A, { en: EN }, NOW);
    await expect(shootFront(down.env, A, 'en', NOW)).rejects.toThrow(/503/); expect(down.front()).toBeUndefined();
  });

  it('is shot so many times a day at most, for everyone together', async () => {
    const w = world(); await follow(w.env, A, { en: EN }, NOW);
    w.raw.prepare("INSERT INTO spend (key, day, n) VALUES ('fronts', ?, ?)").run(new Date(NOW).toISOString().slice(0, 10), FRONTS_A_DAY);
    expect([await shootFront(w.env, A, 'en', NOW), w.asked.length, w.front()]).toEqual(['idle', 0, undefined]);
    expect(await shootFront(w.env, A, 'en', NOW + 86_400_000)).toBe('shot');
  });

  it('gives way on a dark phone to the dark shot of a work that follows the phone, which is of the work as it was written', async () => {
    const w = await pictured(), cover = `/play/${A}/assets/${COVER_NAME}?hl=en`;
    expect(shotFor(cover, true)).toBe(`/play/${A}/assets/${DARK_NAME}?hl=en`);
    expect(await w.file('?hl=en', DARK_NAME)).toBe(await w.file('?hl=en'));
    w.kept.set(`pages/${A}/assets/${DARK_NAME}`, 'dark front'); expect(await w.file('?hl=en', DARK_NAME)).toBe('dark front');
  });
});
