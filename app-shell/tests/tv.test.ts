import { describe, expect, it } from 'vitest';
import { API_ORIGIN, arrival, askStatus, clock, colsFor, heavyOf, mineFeed, pagesOf, pairCodeOf, pairUrl, parseTvQuery, playSrc, progressOf, SAFE, safeFor, safeQuery, tvAsk, tvClaim, tvCommand, tvPair, tvPlaying, tvState, type TvPage } from '../web/src/tv/tvData.js';
import { matchLounge, plainWords, voiceCommandOf, voiceMissSaid } from '../web/src/tv/tvVoice.js';

/*
 * Tiffin TV's data and voice: the 5% overscan box on both a lying-down set (1920×1080) and one standing upright on its
 * rotating stand (1080×1920), the address it opens at, the Lounge feed cut to what the TV shows, a page asked for by its
 * link, the pair code, and the spoken command read off what Scribe heard.
 */
const page = (over: Partial<TvPage> = {}): TvPage => ({ id: 'pg_abcdefghijklmnop1234', title: '티핀 만물쇼', tiffin: '티핀 만물쇼 컬렉션', color: '#16110d', ...over });

describe('the box a set shows', () => {
  it('is 5% of the screen on each side: 96/54 lying down, 54/96 standing up', () => {
    expect(SAFE).toEqual({ top: 54, right: 96, bottom: 54, left: 96 });
    expect(safeFor(1920, 1080)).toEqual(SAFE);
    expect(safeFor(1080, 1920)).toEqual({ top: 96, right: 54, bottom: 96, left: 54 });
    expect(safeQuery()).toBe('54,96,54,96');
  });

  it('gives the shelf four columns lying down and two standing up', () => {
    expect(colsFor(1920, 1080)).toBe(4);
    expect(colsFor(1080, 1920)).toBe(2);
  });
});

describe('the address it opens at', () => {
  it('reads ?p=&k= exactly as the app does, and drops a page id that is not one', () => {
    const key = 'g1.' + 'A'.repeat(43);
    expect(parseTvQuery(`?p=pg_0i052a433t682x5u70&k=${key}&tv=1&guide=1`)).toEqual({ p: 'pg_0i052a433t682x5u70', k: key, code: null, guide: true });
    expect(parseTvQuery('?p=../../etc')).toEqual({ p: null, k: null, code: null, guide: false });
    expect(parseTvQuery('?k=short')).toEqual({ p: null, k: null, code: null, guide: false });
    expect(parseTvQuery('?code=4829')).toEqual({ p: null, k: null, code: '4829', guide: false });
    expect(parseTvQuery('?code=48x9').code).toBeNull();
  });

  it('plays a page by the app\'s own route, its safe box told and tv=1 as the hint', () => {
    const src = playSrc(page({ changed: 1798273020950, key: 'g1.' + 'B'.repeat(43) }));
    expect(src).toContain('/play/pg_abcdefghijklmnop1234?tfsafe=54,96,54,96');
    expect(src).toContain('v=1798273020950');
    expect(src).toContain('k=g1.');
    expect(src.endsWith('&tv=1')).toBe(true);
    expect(playSrc(page())).toBe('/play/pg_abcdefghijklmnop1234?tfsafe=54,96,54,96&tv=1');
  });
});

describe('the pair code on the gate', () => {
  it('is four digits from four random bytes, padded', () => {
    expect(pairCodeOf([0, 0, 0, 0])).toBe('0000');
    expect(pairCodeOf([0, 0, 0, 7])).toBe('0007');
    expect(pairCodeOf([0xff, 0xff, 0xff, 0xff])).toHaveLength(4);
    expect(pairCodeOf([0, 0, 0x27, 0x10])).toBe(String(((0x2710) >>> 0) % 10000).padStart(4, '0'));
  });

  it('makes the QR\'s address at the origin it is served from', () => {
    expect(pairUrl('https://staging.tiffin.club', '4829')).toBe('https://staging.tiffin.club/tv/pair?c=4829');
    expect(pairUrl('https://staging.tiffin.club/', '0007')).toBe('https://staging.tiffin.club/tv/pair?c=0007');
  });
});

describe('the Lounge feed, cut to what the TV shows', () => {
  const raw = {
    pages: [
      { id: 'pg_454b661i066u0m0i6f', title: 'FORMA VIVA', tiffin: 'Neon 코드 시네마', color: '#f3efe6', cover: '/play/pg_454b661i066u0m0i6f/assets/tiffin-front.jpg', changed: 1798272371718, maker: { name: 'Kiwon', picture: '' }, feat: { kind: 'canvas', cat: 'science', tags: [] }, bytes: 124358 },
      { id: 'pg_094c4d0h266g2b1f6p', title: 'LUMEN FORM', tiffin: 'Neon 코드 시네마', color: 'red; } body { x: y', cover: 'javascript:alert(1)', feat: { kind: 'scene' } },
      { id: 'not-a-page', title: 'x' },
      null,
    ],
  };
  it('keeps only real pages, only plain colours and covers, and marks what leans on the GPU', () => {
    const list = pagesOf(raw);
    expect(list).toHaveLength(2);
    expect(list[0]).toEqual({ id: 'pg_454b661i066u0m0i6f', title: 'FORMA VIVA', tiffin: 'Neon 코드 시네마', color: '#f3efe6', cover: '/play/pg_454b661i066u0m0i6f/assets/tiffin-front.jpg', maker: 'Kiwon', changed: 1798272371718, heavy: true });
    expect(list[1]!.color).toBe('#0f0f10');
    expect(list[1]!.cover).toBeUndefined();
    expect(list[1]!.heavy).toBe(true);
    expect(pagesOf(null)).toEqual([]);
    expect(pagesOf({ pages: 'no' })).toEqual([]);
    expect(heavyOf({ kind: 'text' }, 1000)).toBe(false);
    expect(heavyOf({ kind: 'svg', cat: 'game' })).toBe(true);
    expect(heavyOf({ kind: 'text', tags: ['webgl'] })).toBe(true);
    expect(heavyOf(null, 3_000_000)).toBe(true);
  });
});

describe('a page asked for by its link', () => {
  const get = (status: number, body: unknown = null) => async () => new Response(body === null ? '' : JSON.stringify(body), { status });
  it('opens and is named from its look, or says why it does not', async () => {
    expect(await arrival('pg_0i052a433t682x5u70', null, get(403) as never)).toEqual({ closed: 'private' });
    expect(await arrival('pg_0i052a433t682x5u70', null, get(404) as never)).toEqual({ closed: 'missing' });
    const r = await arrival('pg_0i052a433t682x5u70', null, get(200, { updatedAt: 1798273020950, look: { title: '티핀은 도대체 뭐 하는 곳인가', tiffin: '🎬 티핀 만물쇼', color: '#16110d' } }) as never);
    expect(r).toEqual({ page: { id: 'pg_0i052a433t682x5u70', title: '티핀은 도대체 뭐 하는 곳인가', tiffin: '🎬 티핀 만물쇼', color: '#16110d', changed: 1798273020950 } });
    const keyed = await arrival('pg_0i052a433t682x5u70', 'g1.' + 'C'.repeat(43), get(200, { own: { title: 'Mine', tiffin: 't', color: '#000' } }) as never) as { page: TvPage };
    expect(keyed.page.key).toBe('g1.' + 'C'.repeat(43));
    expect(await arrival('pg_0i052a433t682x5u70', null, (async () => { throw new Error('offline'); }) as never, [0, 0])).toEqual({ closed: 'unanswered' });
    expect(await arrival('pg_0i052a433t682x5u70', null, get(503) as never, [0, 0])).toEqual({ closed: 'unanswered' });
  });
});

describe('the HUD\'s clock and bar', () => {
  it('counts the work\'s own time where it reports one, else the channel\'s place', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(118.7)).toBe('1:58');
    expect(clock(-3)).toBe('0:00');
    expect(progressOf({ t: 59, d: 118 }, 0, 10)).toBeCloseTo(50);
    expect(progressOf(null, 2, 10)).toBeCloseTo(30);
    expect(progressOf(null, 0, 0)).toBe(0);
    expect(progressOf({ t: 5, d: 0 }, 4, 5)).toBeCloseTo(100);
  });
});

describe('what the TV heard, turned into what it does', () => {
  it('reads the command off the words, Korean or English or mixed', () => {
    expect(voiceCommandOf('다음 채널')).toEqual({ kind: 'next' });
    expect(voiceCommandOf('다음 거 틀어줘')).toEqual({ kind: 'next' });
    expect(voiceCommandOf('next')).toEqual({ kind: 'next' });
    expect(voiceCommandOf('이전 채널')).toEqual({ kind: 'prev' });
    expect(voiceCommandOf('뒤로')).toEqual({ kind: 'prev' });
    expect(voiceCommandOf('재생해줘')).toEqual({ kind: 'play' });
    expect(voiceCommandOf('정지')).toEqual({ kind: 'pause' });
    expect(voiceCommandOf('멈춰')).toEqual({ kind: 'pause' });
    expect(voiceCommandOf('처음부터 다시')).toEqual({ kind: 'again' });
    expect(voiceCommandOf('채널 목록 보여줘')).toEqual({ kind: 'shelf' });
    expect(voiceCommandOf('그만 보고 꺼줘')).toEqual({ kind: 'exit' });
    expect(voiceCommandOf('말하기 켜')).toEqual({ kind: 'listen' });
    expect(voiceCommandOf('처음부터 다시 틀어줘')).toEqual({ kind: 'again' });
  });

  it('turns anything else into a search of the Lounge the shelf holds, the asking verb taken out', () => {
    const q = voiceCommandOf('고양이 영상 찾아줘');
    expect(q.kind).toBe('search');
    expect(q.kind === 'search' && q.q).toContain('고양이');
    expect((voiceCommandOf('만물쇼 검색해줘') as { q: string }).q).toBe('만물쇼');
    expect(plainWords('다음 채널!')).toBe('다음채널');
  });

  it('finds the Lounge page a spoken search names: every word where it counts most, none for a miss', () => {
    const pages = [
      page({ id: 'pg_aaaaaaaaaaaaaaaaaaaa', title: 'FORMA VIVA — 3D 직교 투영 공간 추론', tiffin: 'Neon 코드 시네마' }),
      page({ id: 'pg_bbbbbbbbbbbbbbbbbbbb', title: 'LUMEN FORM — 광학 카우스틱 시네마', tiffin: 'Neon 코드 시네마' }),
      page({ id: 'pg_cccccccccccccccccccc', title: '티핀은 도대체 뭐 하는 곳인가 — 만물쇼 v2', tiffin: '티핀 만물쇼' }),
    ];
    expect(matchLounge(pages, '만물쇼')?.id).toBe('pg_cccccccccccccccccccc');
    expect(matchLounge(pages, '광학 카우스틱')?.id).toBe('pg_bbbbbbbbbbbbbbbbbbbb');
    expect(matchLounge(pages, 'Neon')?.id).toBe('pg_aaaaaaaaaaaaaaaaaaaa');
    expect(matchLounge(pages, '우주 전쟁')).toBeNull();
    expect(matchLounge(pages, '')).toBeNull();
  });

  it('says out loud why the TV cannot hear, and names the paired phone for the set\'s own mic', () => {
    expect(voiceMissSaid('nomic')).toBe('TV 마이크 권한/미지원 — 페어링된 폰 마이크로 말해 주세요');
    expect(voiceMissSaid('mic')).toContain('페어링된 폰 마이크');
    expect(voiceMissSaid('signin')).toContain('로그인');
    expect(voiceMissSaid('noserver')).toContain('말하기');
    expect(voiceMissSaid('spent')).toContain('오늘');
    expect(voiceMissSaid('down')).toContain('페어링된 폰 마이크');
  });
});

describe('the paired session and the phone\'s remote (src/tv/tv.ts)', () => {
  type Call = { url: string; init?: { method?: string; headers?: Record<string, string>; body?: string; credentials?: string } };
  const serve = (status: number, body: unknown, log?: Call[]) => (async (url: string, init?: Call['init']) => {
    log?.push({ url, init });
    return new Response(body === null ? '' : JSON.stringify(body), { status });
  }) as never;

  it('reads the gate\'s code, tv and two bearer keys, and nothing from an answer that is not one', async () => {
    const log: Call[] = [];
    const s = await tvPair(serve(200, { code: '0427', tv: 'tv_abcdefghijkl', token: 'tv_abcdefghijkl.secretsecretsecret', frame: 'tv_abcdefghijkl.frameframeframe' }, log));
    expect(s).toEqual({ code: '0427', tv: 'tv_abcdefghijkl', token: 'tv_abcdefghijkl.secretsecretsecret', frame: 'tv_abcdefghijkl.frameframeframe' });
    expect(log[0]!.url).toBe('/api/tv/pair');
    expect(log[0]!.init?.method).toBe('POST');
    expect(log[0]!.init?.headers?.['x-tiffin']).toBe('1');
    expect(await tvPair(serve(404, { error: 'NOT_FOUND' }))).toBeNull();
    expect(await tvPair(serve(200, { code: '12', tv: 'tv_abcdefghijkl', token: 't', frame: 'f' }))).toBeNull();
  });

  it('asks the state with the set\'s bearer token and keeps only commands it knows, after `after`', async () => {
    const log: Call[] = [];
    const st = await tvState('tv_abcdefghijkl', 'tv_abcdefghijkl.secretsecretsecret', 4, serve(200, {
      ok: true, paired: true, user: { name: 'Kiwon' }, seq: 6,
      commands: [{ seq: 5, kind: 'next' }, { seq: 6, kind: 'openPage', page: 'pg_abcdefghijklmnop1234' }, { seq: 7, kind: 'explode' }],
      playing: { id: 'pg_abcdefghijklmnop1234', title: 'Paper boats', paused: false, at: 1, rev: '2:' },
    }, log));
    expect(log[0]!.url).toBe('/api/tv/state?tv=tv_abcdefghijkl&after=4');
    expect(log[0]!.init?.headers?.authorization).toBe('Bearer tv_abcdefghijkl.secretsecretsecret');
    expect(st).toEqual({ paired: true, user: { name: 'Kiwon' }, seq: 6, commands: [{ seq: 5, kind: 'next' }, { seq: 6, kind: 'openPage', page: 'pg_abcdefghijklmnop1234' }], playing: { id: 'pg_abcdefghijklmnop1234', title: 'Paper boats', paused: false, at: 1, rev: '2:' } });
    expect(await tvState('tv_abcdefghijkl', 't', 0, serve(401, { error: 'SIGN_IN' }))).toBeNull();
  });

  it('reports what the set plays with its bearer token, and answers its revision', async () => {
    const log: Call[] = [];
    const p = await tvPlaying('tv_abcdefghijkl.secretsecretsecret', 'pg_abcdefghijklmnop1234', true, serve(200, { ok: true, playing: { id: 'pg_abcdefghijklmnop1234', title: 'Paper boats', paused: true, at: 2, rev: '3:abc' } }, log));
    expect(p?.rev).toBe('3:abc');
    expect(log[0]!.url).toBe('/api/tv/playing');
    expect(log[0]!.init?.headers?.authorization).toContain('Bearer tv_abcdefghijkl.');
    expect(JSON.parse(log[0]!.init?.body ?? '{}')).toEqual({ pageId: 'pg_abcdefghijklmnop1234', paused: true });
  });

  it('claims, commands and asks with the phone\'s own session, keeping the app\'s x-tiffin header', async () => {
    const log: Call[] = [];
    expect(await tvClaim('0427', serve(200, { ok: true, tv: 'tv_abcdefghijkl', user: { name: 'Kiwon' }, playing: null }, log))).toEqual({ ok: true, tv: 'tv_abcdefghijkl', user: { name: 'Kiwon' }, playing: null });
    expect(log[0]!.init?.headers?.['x-tiffin']).toBe('1');
    expect(JSON.parse(log[0]!.init?.body ?? '{}')).toEqual({ c: '0427' });
    expect(await tvClaim('0427', serve(404, { error: 'NO_CODE' }))).toEqual({ error: 'NO_CODE' });
    expect(await tvCommand('tv_abcdefghijkl', 'openPage', 'pg_abcdefghijklmnop1234', serve(200, { ok: true }, log))).toBe(true);
    expect(JSON.parse(log[1]!.init?.body ?? '{}')).toEqual({ tv: 'tv_abcdefghijkl', kind: 'openPage', page: 'pg_abcdefghijklmnop1234' });
    expect(await tvAsk('pg_abcdefghijklmnop1234', 'make the sea warmer', serve(201, { ask: { id: 'ak_aaaaaaaaaaaa', words: 'make the sea warmer', state: 'waiting', at: 1 } }, log))).toMatchObject({ ask: { state: 'waiting' } });
    expect(log[2]!.url).toBe('/api/pages/pg_abcdefghijklmnop1234/asks');
    expect(await tvAsk('pg_abcdefghijklmnop1234', 'x', serve(429, { error: 'ASK_LIMIT' }))).toEqual({ error: 'ASK_LIMIT' });
  });

  it('reads Mine by the bearer token, and lays a paired TV\'s frame key on its play address', async () => {
    const log: Call[] = [];
    const list = await mineFeed('tv_abcdefghijkl.secretsecretsecret', serve(200, { pages: [{ id: 'pg_abcdefghijklmnop1234', title: 'Paper boats', tiffin: 't', color: '#16110d' }] }, log));
    expect(list.map((p) => p.id)).toEqual(['pg_abcdefghijklmnop1234']);
    expect(log[0]!.init?.headers?.authorization).toBe('Bearer tv_abcdefghijkl.secretsecretsecret');
    expect(API_ORIGIN).toBe('');
    expect(playSrc(page(), 'tv_abcdefghijkl.frameframeframe')).toBe('/play/pg_abcdefghijklmnop1234?tfsafe=54,96,54,96&tvk=tv_abcdefghijkl.frameframeframe&tv=1');
  });

  it('says in one line what an ask stands at', () => {
    expect(askStatus({ id: 'a', words: 'w', state: 'waiting', at: 1 })).toContain('기다리는 중');
    expect(askStatus({ id: 'a', words: 'w', state: 'taken', at: 1 })).toContain('작업 중');
    expect(askStatus({ id: 'a', words: 'w', state: 'done', at: 1, said: 'The sea at dusk' })).toContain('The sea at dusk');
    expect(askStatus({ id: 'a', words: 'w', state: 'failed', at: 1, said: 'No' })).toContain('실패');
  });
});
