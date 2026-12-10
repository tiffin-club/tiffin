import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { itemOf, markOf, readStore, storeUrl } from '../src/store/read.js';
import { pageChoices, titleOf } from '../src/store/piece.js';
import { stores } from '../src/store/routes.js';
import { d1 } from './d1.js';

const ORIGIN = 'https://staging.tiffin.club';
/** The products that may lead the knit store's tiffin: in stock first. */
const LEADS = [{ name: 'Silk Mohair 20g', image: 'https://m.knit.example/web/product/big/1.jpg' }, { name: 'Hook "4/0" & co', image: 'https://yarna.cafe24.com/web/hook.jpg' }];
const ld = (o: object): string => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;

/** A Cafe24-shaped store: a front page leading to two products, each describing itself in JSON-LD. */
const SHOP: Record<string, string> = {
  'https://m.knit.example/': `<html><head><meta property="og:site_name" content="뜨개실 쇼핑몰 니트(KNIT-A)"><meta name="theme-color" content="#B5462F">
    ${ld({ '@context': 'https://schema.org', '@type': 'Organization', name: 'knit', sameAs: ['https://www.youtube.com/channel/UC1', 'https://www.instagram.com/knit'] })}</head>
    <body><h1 class="logo"><a href="/"><img src="/web/upload/logo/logo_new.jpg"></a></h1>
    <div class="swiper-slide"><img src="https://yarna.cafe24.com/web/upload/banner2/mohair_m1.jpg"></div><img src="/web/upload/landing/linen.jpg">
    <img src="/web/upload/banner/instalogo2.png"><img src="/web/upload/icon_1.png"><img src="https://tracker.example/banner/ad.jpg">
    <a href="/product/모헤어/101/category/1/display/2/">a</a><a href="/product/모헤어/101/category/9/">again</a>
    <a href="/product/detail.html?product_no=102">b</a><a href="https://elsewhere.example/product/x/7/">not theirs</a>
    <iframe src="https://www.youtube.com/embed/WMYuFo6T6E8?si=x"></iframe></body></html>`,
  'https://m.knit.example/product/detail.html?product_no=101': `<html><head>${ld({ '@context': 'https://schema.org', '@type': 'ProductGroup', '@id': 'https://knit.example/product/mohair/101/', name: 'Silk Mohair 20g', variesBy: ['color'],
    hasVariant: [
      { '@type': 'Product', name: 'Silk Mohair 1 Cream', image: ['https://m.knit.example/web/product/big/1.jpg'], description: 'Fine, light mohair.', color: '1 Cream', offers: { '@type': 'Offer', priceCurrency: 'KRW', price: 16000, availability: 'https://schema.org/InStock' }, aggregateRating: { '@type': 'AggregateRating', ratingValue: 5, reviewCount: 3 } },
      { '@type': 'Product', name: 'Silk Mohair 2 Ash', image: ['https://tracker.example/2.jpg'], color: '2 Ash', offers: { '@type': 'Offer', priceCurrency: 'KRW', price: 16000, availability: 'https://schema.org/OutOfStock' } },
    ] })}</head><body><img src="//m.knit.example/web/product/extra/big/2.jpg"><img src="//m.knit.example/web/product/small/1s.jpg">
    <div class="cont"><img src="/web/upload/NNEditor/2026/mobile/scene1.jpg"><img src="/web/upload/NNEditor/2026/mobile/scene2.jpg"></div></body></html>`,
  'https://m.knit.example/product/detail.html?product_no=102': `<html><head>${ld({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Product', name: 'Hook "4/0" & co', image: '//yarna.cafe24.com/web/hook.jpg', offers: { '@type': 'Offer', priceCurrency: 'KRW', price: '7400', availability: 'https://schema.org/OutOfStock' } }] })}</head>
    <body><a href="https://youtu.be/abcdefghijk">how to</a><img src="/web/upload/NNEditor/2026/mobile/scene1.jpg"></body></html>`,
};
/** The store's logo: a picture, small enough to carry inline. */
const LOGO = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const net = (pages = SHOP) => {
  const asked: string[] = [];
  const get = async (u: string): Promise<Response> => {
    asked.push(u);
    if (u === 'https://m.knit.example/web/upload/logo/logo_new.jpg') return new Response(LOGO, { headers: { 'content-type': 'image/png' } });
    const h = pages[u]; return h ? new Response(h, { headers: { 'content-type': 'text/html' } }) : new Response('no', { status: 404 });
  };
  return { get, asked };
};

/** An R2 bucket that keeps objects in memory. */
const bucket = () => {
  const kept = new Map<string, string>();
  const r2 = {
    put: async (k: string, v: string) => { kept.set(k, v); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)! } : null),
  };
  return { r2: r2 as unknown as R2Bucket, kept };
};

async function signedIn(r2?: R2Bucket, shared = d1()) {
  const { db, raw } = shared;
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
  const jar = new Map<string, string>();
  const { get } = net();
  const go = async (path: string, init: { method?: string; body?: unknown; stream?: boolean } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (init.method === 'POST') headers.set('x-tiffin', '1');
    if (init.stream) headers.set('accept', 'application/x-ndjson');
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body ? { body: JSON.stringify(init.body) } : {}) });
    const r = (await account(req, env as never)) ?? (await stores(req, env, [{ id: 'first', title: 'House', tiffin: 'Weather', color: '#000', likes: 0 }], get))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me');
  await go('/auth/test', { method: 'POST' });
  await go('/api/age', { method: 'POST', body: { year: 1990 } });
  await go('/api/join', { method: 'POST', body: {} });
  return { go, raw, db: shared };
}

describe('a store, read as it answers for itself', () => {
  it('takes each product from its own JSON-LD: price, colours and stock as given, photos only from the store', async () => {
    const s = (await readStore(new URL('https://m.knit.example/'), net().get))!;
    expect(s).toMatchObject({ host: 'm.knit.example', name: '뜨개실 쇼핑몰 니트(KNIT-A)', mark: 'KNIT-A', channel: 'https://www.youtube.com/channel/UC1' });
    expect(s.items).toHaveLength(2);
    const [mohair, hook] = s.items;
    expect(mohair).toMatchObject({ name: 'Silk Mohair 20g', url: 'https://knit.example/product/mohair/101/', price: 16000, currency: 'KRW', available: true, about: 'Fine, light mohair.', rating: { value: 5, count: 3 } });
    expect(mohair!.colours).toEqual([{ name: '1 Cream', image: 'https://m.knit.example/web/product/big/1.jpg', available: true, price: 16000 }, { name: '2 Ash', available: false, price: 16000 }]);
    expect(hook).toMatchObject({ price: 7400, available: false, images: ['https://yarna.cafe24.com/web/hook.jpg'], clip: 'abcdefghijk' });
    expect(s.videos).toEqual(['WMYuFo6T6E8', 'abcdefghijk']);
  });

  it('reads the brand kit and every picture the store shows: logo, color, banners, gallery and scenes', async () => {
    const s = (await readStore(new URL('https://m.knit.example/'), net().get))!;
    expect(s.kit).toEqual({
      logo: 'https://m.knit.example/web/upload/logo/logo_new.jpg', color: '#b5462f',
      // Carried inline, so the page can read the brand's colors from it (the store's pictures refuse other sites' reading).
      logoData: 'data:image/png;base64,iVBORw0KGgoBAgM=',
      banners: ['https://yarna.cafe24.com/web/upload/banner2/mohair_m1.jpg', 'https://m.knit.example/web/upload/landing/linen.jpg'],
    });
    expect(s.items[0]!.images).toEqual(['https://m.knit.example/web/product/big/1.jpg', 'https://m.knit.example/web/product/extra/big/2.jpg']);
    // A picture every product carries (a store's notice, its size chart) is the store's boilerplate, not a scene.
    expect(s.items[0]!.scenes).toEqual(['https://m.knit.example/web/upload/NNEditor/2026/mobile/scene2.jpg']);
    expect(s.items[1]!.scenes).toEqual([]);
  });

  it('names an option by what follows the product’s name, once each, with its own price', () => {
    const html = `<script type="application/ld+json">${JSON.stringify({ '@type': 'ProductGroup', name: 'Twist Lace Tips [7504]', hasVariant: [
      { '@type': 'Product', name: 'Twist Lace Tips [7504] 2.0mm', offers: { price: 15500, priceCurrency: 'KRW' } },
      { '@type': 'Product', name: 'Twist Lace Tips [7504] 2.0mm', offers: { price: 15500, priceCurrency: 'KRW' } },
      { '@type': 'Product', name: 'Twist Lace Tips [7504] 3.5mm', offers: { price: 16500, priceCurrency: 'KRW', availability: 'https://schema.org/SoldOut' } },
    ] })}</script>`;
    expect(itemOf(html, 'https://m.knit.example/p', 'knit.example')!.colours).toEqual([
      { name: '2.0mm', available: true, price: 15500 }, { name: '3.5mm', available: false, price: 16500 },
    ]);
  });

  it('never leaves the store: other sites and private addresses are not read', async () => {
    const { get, asked } = net();
    await readStore(new URL('https://m.knit.example/'), get);
    expect(asked.every((u) => new URL(u).hostname === 'm.knit.example')).toBe(true);
    for (const bad of ['http://knit.example', 'https://127.0.0.1/', 'https://localhost/', 'https://user:pw@knit.example/', 'https://knit.example:8443/', 'javascript:alert(1)', 'knit']) expect(storeUrl(bad)).toBeNull();
    expect(markOf('Hello Store')).toBe('Hello Store');
  });
});

describe('a store becomes a tiffin', () => {
  it('is made by someone signed in, one per store, and shows in their Mine and in the Lounge', async () => {
    const s = await signedIn();
    // Made, it offers the products that could lead it; until its pages are published it is its cover alone.
    expect(await (await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } })).json()).toEqual({ tiffin: { id: 'knit-example', name: 'KNIT-A' }, leads: LEADS, pages: [1, 2], yours: true });
    await s.go('/api/make', { method: 'POST', body: { url: 'https://www.knit.example/' } }).catch(() => null);
    expect(s.raw.prepare('SELECT COUNT(*) AS n FROM tiffins').get()).toEqual({ n: 1 });
    const mine = (await (await s.go('/api/feed?tab=mine')).json()) as { pages: { id: string; title: string; tiffin: string }[] };
    expect(mine.pages).toEqual([expect.objectContaining({ id: 't-knit-example', tiffin: 'KNIT-A' })]);
    const lounge = (await (await s.go('/api/feed')).json()) as { pages: { id: string }[] };
    expect(lounge.pages.map((p) => p.id)).toEqual(['t-knit-example', 'first']);
  });

  // The page's colour is the brand's, never a colour of tiffin's own (owner 12-10): the band under the status bar and the
  // page's backdrop start from what the store states, and from nothing where it states none, until the page tells its own.
  it('gives each page the store\u2019s own brand colour, and none where the store states none', async () => {
    const s = await signedIn();
    await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } });
    const feed = async (): Promise<{ id: string; color: string }[]> => ((await (await s.go('/api/feed?tab=mine')).json()) as { pages: { id: string; color: string }[] }).pages;
    expect((await feed())[0]).toMatchObject({ id: 't-knit-example', color: '#b5462f' });
    s.raw.prepare('UPDATE tiffins SET data = ?').run(JSON.stringify({ host: 'm.knit.example', mark: 'KNIT-A', at: 'x', pieces: [] }));
    expect((await feed())[0]!.color).toBe('');
  });

  it('publishes as many product pages as asked, the chosen one first, and meters every publish by its pages', async () => {
    const s = await signedIn();
    await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } });
    const hook = 'Hook "4/0" & co';
    expect(await (await s.go('/api/publish', { method: 'POST', body: { id: 'knit-example', lead: hook, pages: 3 } })).json()).toEqual({ tiffin: { id: 'knit-example', name: 'KNIT-A' }, pages: 2 });
    const mine = (await (await s.go('/api/feed?tab=mine')).json()) as { pages: { id: string; title: string }[] };
    expect(mine.pages.map((p) => [p.id, p.title])).toEqual([['t-knit-example', 'knit.example'], ['t-knit-example.1', hook], ['t-knit-example.2', 'Silk Mohair 20g']]);
    await s.go('/api/publish', { method: 'POST', body: { id: 'knit-example', lead: 'Silk Mohair 20g', pages: 1 } });
    // Narrowing to one product publishes nothing new, so nothing more is counted.
    expect(s.raw.prepare('SELECT pages, lead FROM published ORDER BY id').all()).toEqual([{ pages: 2, lead: hook }]);
    // Made again, it keeps the pages it was published with.
    await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } });
    expect(((await (await s.go('/api/feed?tab=mine')).json()) as { pages: unknown[] }).pages).toHaveLength(2);
    for (const [body, status] of [[{ id: 'knit-example', lead: hook, pages: 7 }, 400], [{ id: 'knit-example', lead: hook, pages: 0 }, 400], [{ id: 'knit-example', lead: hook, pages: '3' }, 400], [{ id: 'knit-example', lead: 'Nothing', pages: 1 }, 400], [{ id: 'nope', lead: hook, pages: 1 }, 404]] as const) {
      expect((await s.go('/api/publish', { method: 'POST', body })).status).toBe(status);
    }
    expect(s.raw.prepare('SELECT COUNT(*) AS n FROM published').get()).toEqual({ n: 1 });
  });

  it('offers only page counts the store can fill: 1, 3 and 6, each at most the products that could lead', () => {
    expect([1, 2, 4, 6].map(pageChoices)).toEqual([[1], [1, 2], [1, 3, 4], [1, 3, 6]]);
  });

  it('publishes any count from one to six', async () => {
    const s = await signedIn();
    await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } });
    expect(await (await s.go('/api/publish', { method: 'POST', body: { id: 'knit-example', lead: 'Silk Mohair 20g', pages: 2 } })).json()).toEqual({ tiffin: { id: 'knit-example', name: 'KNIT-A' }, pages: 2 });
  });

  it('counts a publish by the products it puts out that were not out before', async () => {
    const s = await signedIn();
    await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } });
    const publish = (lead: string, pages: number) => s.go('/api/publish', { method: 'POST', body: { id: 'knit-example', lead, pages } });
    await publish('Silk Mohair 20g', 1);
    await publish('Hook "4/0" & co', 1);
    await publish('Silk Mohair 20g', 3);
    // Changing only which product leads puts nothing new out.
    await publish('Hook "4/0" & co', 3);
    expect(s.raw.prepare('SELECT pages, lead FROM published ORDER BY id').all()).toEqual([
      { pages: 1, lead: 'Silk Mohair 20g' }, { pages: 1, lead: 'Hook "4/0" & co' }, { pages: 1, lead: 'Silk Mohair 20g' },
    ]);
  });

  it('lets only the person who holds a store tiffin publish it; anyone else who makes it is sent to it', async () => {
    const a = await signedIn();
    await a.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } });
    await a.go('/api/publish', { method: 'POST', body: { id: 'knit-example', lead: 'Silk Mohair 20g', pages: 1 } });
    a.raw.prepare("UPDATE people SET email = 'brand@knit.example'").run();
    const b = await signedIn(undefined, a.db);
    expect(await (await b.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } })).json()).toEqual({ tiffin: { id: 'knit-example', name: 'KNIT-A' }, leads: LEADS, pages: [1, 2], yours: false });
    const r = await b.go('/api/publish', { method: 'POST', body: { id: 'knit-example', lead: 'Hook "4/0" & co', pages: 3 } });
    expect([r.status, await r.json()]).toEqual([403, { error: 'NOT_YOURS' }]);
    expect(a.raw.prepare('SELECT COUNT(*) AS n FROM published').get()).toEqual({ n: 1 });
    expect(((await (await a.go('/api/feed?tab=mine')).json()) as { pages: unknown[] }).pages).toHaveLength(2);
  });

  it('keeps a store with whoever made it first, unless that was a staging test person', async () => {
    const s = await signedIn();
    const holder = () => (s.raw.prepare('SELECT made_by FROM tiffins').get() as { made_by: string }).made_by;
    await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } });
    const me = holder();
    const someone = (id: string, email: string) => s.raw.prepare('INSERT INTO people (id, email, created_at) VALUES (?, ?, 0)').run(id, email);
    someone('g_real', 'real@example.com');
    someone('test-other', 'test-other@staging.tiffin.club');
    s.raw.prepare('UPDATE tiffins SET made_by = ?').run('g_real');
    await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } });
    expect(holder()).toBe('g_real');
    s.raw.prepare('UPDATE tiffins SET made_by = ?').run('test-other');
    await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } });
    expect(holder()).toBe(me);
  });

  it('streams what it reads when asked: the store, each product photo, then the outcome', async () => {
    const s = await signedIn();
    const r = await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' }, stream: true });
    expect(r.headers.get('content-type')).toBe('application/x-ndjson');
    const lines = (await r.text()).trim().split('\n').map((l) => JSON.parse(l));
    expect(lines).toEqual([
      { store: { mark: 'KNIT-A', host: 'm.knit.example' } },
      { item: { name: 'Silk Mohair 20g', image: 'https://m.knit.example/web/product/big/1.jpg' } },
      { item: { name: 'Hook "4/0" & co', image: 'https://yarna.cafe24.com/web/hook.jpg' } },
      { tiffin: { id: 'knit-example', name: 'KNIT-A' }, leads: LEADS, pages: [1, 2], yours: true },
    ]);
  });

  it('plays its cover and a page per product, framed by the app only, with pictures only from the store, and nothing it read runs', async () => {
    const s = await signedIn();
    await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } });
    await s.go('/api/publish', { method: 'POST', body: { id: 'knit-example', lead: 'Silk Mohair 20g', pages: 3 } });
    const r = await s.go('/play/t-knit-example');
    const csp = r.headers.get('content-security-policy')!;
    expect(csp).toContain('img-src data: blob: https://i.ytimg.com https://m.knit.example https://yarna.cafe24.com;');
    expect(csp).toContain(`frame-ancestors ${ORIGIN}`);
    const cover = await r.text();
    expect(cover).toContain('<section class="face front"');
    expect(cover).not.toContain('class="face back"');
    expect(cover).toContain('data:image/png;base64,iVBORw0KGgoBAgM=');

    // A product page: its photographs, its price, its options as the store sells them, Buy at the product's own page.
    const mohair = await (await s.go('/play/t-knit-example.1')).text();
    expect(mohair).toContain('₩16,000');
    expect(mohair).toContain('src="https://m.knit.example/web/product/big/1.jpg"');
    expect(mohair).toMatch(/data-o="0" aria-pressed="true">.*1 Cream<\/button>/);
    expect(mohair).toMatch(/data-o="1" aria-pressed="false" data-out>2 Ash<\/button>/);
    expect(mohair).toContain('<a class="buy" href="https://knit.example/product/mohair/101/">Buy');
    // What is sold out says so and cannot be bought; what it read is shown as text, never run.
    const hook = await (await s.go('/play/t-knit-example.2')).text();
    expect(hook).toContain('Hook &quot;4/0&quot; &amp; co');
    expect(hook).not.toContain('onerror');
    expect(hook).toContain('₩7,400');
    expect(hook).toContain('aria-disabled="true">Sold out');
    expect(hook).toContain('<a class="watch" href="https://www.youtube.com/watch?v=abcdefghijk">');
    for (const none of ['/play/t-knit-example.3', '/play/t-knit-example-1', '/play/t-nothing-here']) expect((await s.go(none)).status).toBe(404);
  });

  it('keeps what it read whole in R2 when there is one, and only its index in D1', async () => {
    const { r2, kept } = bucket();
    const s = await signedIn(r2);
    await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } });
    await s.go('/api/publish', { method: 'POST', body: { id: 'knit-example', lead: 'Silk Mohair 20g', pages: 3 } });
    expect(JSON.parse(kept.get('tiffins/knit-example.json')!).items).toHaveLength(2);
    const row = s.raw.prepare('SELECT data FROM tiffins').get() as { data: string };
    // D1 keeps the index: the store's name and its pages' names, never what was read.
    expect(JSON.parse(row.data)).toEqual({ host: 'm.knit.example', mark: 'KNIT-A', color: '#b5462f', at: 'tiffins/knit-example.json', pieces: ['Silk Mohair 20g', 'Hook "4/0" & co'] });
    expect(((await (await s.go('/api/feed?tab=mine')).json()) as { pages: unknown[] }).pages[0]).toMatchObject({ id: 't-knit-example', tiffin: 'KNIT-A' });
    expect(await (await s.go('/play/t-knit-example.2')).text()).toContain('₩7,400');
  });

  it('refuses what is not a store address, a store with no products, and too many makes in a day', async () => {
    const s = await signedIn();
    expect((await s.go('/api/make', { method: 'POST', body: { url: 'http://knit.example' } })).status).toBe(400);
    const r = await s.go('/api/make', { method: 'POST', body: { url: 'https://nothing.example/' } });
    expect([r.status, await r.json()]).toEqual([502, { error: 'STORE_UNREACHABLE' }]);
    for (let i = 0; i < 11; i++) await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } });
    expect((await s.go('/api/make', { method: 'POST', body: { url: 'https://m.knit.example/' } })).status).toBe(429);
  });
});

describe('a product page is called by its name, not by the store\'s codes', () => {
  // Owner 12-09, of the store's pages at the foot: "중간에 너무 긴것 있음". The page itself keeps the store's whole name.
  it('leaves out what the store puts in brackets: product codes, brand tags', () => {
    expect(titleOf('니트프로 마인드풀 회전형 조립식 바늘용 케이블 [36601 ~ 36607]')).toBe('니트프로 마인드풀 회전형 조립식 바늘용 케이블');
    expect(titleOf('[Chiaogoo] 치아오구 트위스트 블루 쇼티 세트 [7230-S]')).toBe('치아오구 트위스트 블루 쇼티 세트');
    expect(titleOf('튤립 에티모 무라사키 모사용 코바늘[TEM-010e~105e]')).toBe('튤립 에티모 무라사키 모사용 코바늘');
    expect(titleOf('Silk Mohair 20g')).toBe('Silk Mohair 20g');
    expect(titleOf('[SALE]')).toBe('[SALE]');
  });
});
