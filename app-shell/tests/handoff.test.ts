import { describe, expect, it } from 'vitest';
import { goOf, handoff } from '../src/store/go.js';
import { piecePage } from '../src/store/piece.js';
import { d1 } from './d1.js';

/*
 * Owner 12-18 (VC Lounge D4): a tap on Buy is a checkout handoff, and it is kept with who brought the person there: the
 * store tiffin, its curator, and the fork it came through. No payment and no payout.
 */
const ORIGIN = 'https://staging.tiffin.club';
const PRODUCT = 'https://mejuri.com/shop/products/gemstone-trillion-stacker-ring';

function world() {
  const { db, raw } = d1();
  raw.exec(`INSERT INTO people (id, email, created_at) VALUES ('g_kiwon', 'k@example.com', 1), ('g_friend', 'f@example.com', 1)`);
  raw.exec(`INSERT INTO tiffins (id, origin, name, made_by, data, made_at) VALUES ('mejuri-com', 'https://www.mejuri.com', 'Mejuri', 'g_kiwon', '{"host":"www.mejuri.com","mark":"Mejuri","pieces":["Ring"]}', 1)`);
  raw.exec(`INSERT INTO forks (id, person_id, tiffin_id, name, data, made_at, kept_at) VALUES ('abcdefghijkl', 'g_friend', 'mejuri-com', 'Mejuri', '{"host":"www.mejuri.com","mark":"Mejuri","pieces":["Ring"]}', 2, 2)`);
  const go = (path: string) => handoff(new Request(ORIGIN + path), { DB: db });
  const rows = () => raw.prepare('SELECT page_id, tiffin_id, publisher_id, fork_id, fork_by, person_id, url FROM handoffs').all();
  return { go, rows };
}

describe('Buy on a store tiffin\'s page', () => {
  it('goes through /go to the product, and the page says so', () => {
    const html = piecePage({ origin: 'https://www.mejuri.com', host: 'www.mejuri.com', name: 'Mejuri', mark: 'Mejuri', kit: { banners: [] }, items: [], videos: [] },
      { name: 'Ring', url: PRODUCT, price: 198, currency: 'USD', available: true, images: ['https://mejuri.com/a.jpg'], scenes: [], colours: [], about: '' },
      (to) => goOf(ORIGIN, 't-mejuri-com.1', to));
    expect(html).toContain(`<a class="buy" href="${ORIGIN}/go/t-mejuri-com.1?to=${encodeURIComponent(PRODUCT)}"`);
  });

  it('is kept with the store tiffin and its curator, then sends the person to the store', async () => {
    const w = world();
    const r = (await w.go(`/go/t-mejuri-com.1?to=${encodeURIComponent(PRODUCT)}`))!;
    expect(r.status).toBe(302);
    expect(r.headers.get('location')).toBe(PRODUCT);
    expect(w.rows()).toEqual([{ page_id: 't-mejuri-com.1', tiffin_id: 'mejuri-com', publisher_id: 'g_kiwon', fork_id: null, fork_by: null, person_id: null, url: PRODUCT }]);
  });

  it('through a fork, keeps the fork and whose it is beside the curator', async () => {
    const w = world();
    expect((await w.go(`/go/f-abcdefghijkl.1?to=${encodeURIComponent(PRODUCT)}`))!.status).toBe(302);
    expect(w.rows()).toEqual([{ page_id: 'f-abcdefghijkl.1', tiffin_id: 'mejuri-com', publisher_id: 'g_kiwon', fork_id: 'abcdefghijkl', fork_by: 'g_friend', person_id: null, url: PRODUCT }]);
  });

  it('follows only an address on that store\'s own site, and keeps nothing otherwise', async () => {
    const w = world();
    for (const to of ['https://evil.example/x', 'http://mejuri.com/x', 'javascript:alert(1)', ''])
      expect((await w.go(`/go/t-mejuri-com.1?to=${encodeURIComponent(to)}`))!.status).toBe(404);
    expect((await w.go(`/go/t-nobody.1?to=${encodeURIComponent(PRODUCT)}`))!.status).toBe(404);
    expect(w.rows()).toEqual([]);
  });

  it('answers nothing but /go', async () => {
    expect(await world().go('/api/feed')).toBeNull();
  });
});
