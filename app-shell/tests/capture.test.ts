import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { capture, openable } from '../src/make/capture.js';
import { pickPictures } from '../../cside/box/pictures.mjs';

const at = (p: string): string => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const JPEG = new Uint8Array(20_000).fill(7);

/** C-Side as the app's binding reaches it: it answers what it is asked, and remembers what that was. */
function box(outs: unknown[], status = 200) {
  const asked: { headers: Headers; body: { loads: { url: string; net: string; steps: unknown[] }[] } }[] = [];
  const CSIDE = { fetch: async (_u: string, init: RequestInit) => { asked.push({ headers: new Headers(init.headers), body: JSON.parse(String(init.body)) }); return Response.json({ outs }, { status }); } } as unknown as Fetcher;
  return { CSIDE, asked };
}
const seen = (src: string, w: number, h: number, alt = '', type = 'image/jpeg') => ({ src, alt, w, h, type, b64: 'AAAA' });

describe('capture: the pictures of the pages found for a subject', () => {
  it('opens the pages in C-Side with an open network, in one box for the make, and names what comes back web-N', async () => {
    const b = box([{ ok: true, url: 'https://f1.example/miami', outputs: [[seen('https://f1.example/a.jpg', 1200, 800, ' Kimi  Antonelli '), seen('https://f1.example/b.png', 2000, 1000, 'Podium', 'image/png')]] }]);
    const got = await capture({ CSIDE: b.CSIDE }, 'run_abc', ['https://f1.example/miami']);
    expect(b.asked[0]!.headers.get('x-box')).toBe('run_abc');
    expect(b.asked[0]!.body.loads[0]).toMatchObject({ url: 'https://f1.example/miami', net: 'open', steps: [{ pictures: { max: 6 } }] });
    // The larger first, each with where it came from and what its page said it shows.
    expect(got.map((p) => [p.name, p.from, p.alt])).toEqual([['web-1.png', 'https://f1.example/b.png', 'Podium'], ['web-2.jpg', 'https://f1.example/a.jpg', 'Kimi Antonelli']]);
  });

  it('opens only public https pages, four at most, each once', async () => {
    const b = box([]);
    await capture({ CSIDE: b.CSIDE }, 'r', ['http://a.example/', 'https://localhost/x', 'https://10.0.0.1/', 'https://u:p@a.example/', 'https://a.example/1', 'https://a.example/1', 'https://a.example/2', 'https://a.example/3', 'https://a.example/4', 'https://a.example/5']);
    expect(b.asked[0]!.body.loads.map((l) => l.url)).toEqual(['https://a.example/1', 'https://a.example/2', 'https://a.example/3', 'https://a.example/4']);
    expect(openable('https://a.example/x')?.hostname).toBe('a.example');
    expect(openable('ftp://a.example/')).toBeNull();
  });

  it('gives no pictures, and does not fail, where C-Side is not bound, is down, or answers badly', async () => {
    expect(await capture({}, 'r', ['https://a.example/'])).toEqual([]);
    expect(await capture({ CSIDE: box([], 502).CSIDE }, 'r', ['https://a.example/'])).toEqual([]);
    expect(await capture({ CSIDE: { fetch: async () => { throw new Error('down'); } } as unknown as Fetcher }, 'r', ['https://a.example/'])).toEqual([]);
  });

  it('keeps only still photographs from public https, each once, eight at most', async () => {
    const many = Array.from({ length: 12 }, (_, i) => seen(`https://x.example/${i}.jpg`, 1000 + i, 800));
    const b = box([{ ok: true, outputs: [[...many, seen('https://x.example/0.jpg', 9000, 9000), seen('https://x.example/v.mp4', 1, 1, '', 'video/mp4'), seen('http://x.example/p.jpg', 1000, 800), seen('https://10.0.0.1/p.jpg', 1000, 800)]] }, { ok: false }]);
    const got = await capture({ CSIDE: b.CSIDE }, 'r', ['https://x.example/']);
    expect(got).toHaveLength(8);
    expect(new Set(got.map((p) => p.from)).size).toBe(8);
    expect(got.every((p) => p.from.startsWith('https://x.example/') && /\.(jpg|png|webp|avif)$/.test(p.name))).toBe(true);
  });
});

describe('the box side of capture', () => {
  const held = (type = 'image/jpeg', bytes = JPEG) => ({ type, bytes });

  it('keeps the large photographs first, each once, and what the browser did not receive is fetched', async () => {
    const found = [{ src: 'https://a/s.jpg', alt: 'small', w: 100, h: 100 }, { src: 'https://a/m.jpg', alt: 'm', w: 800, h: 600 }, { src: 'https://a/l.jpg', alt: 'l', w: 1600, h: 900 }, { src: 'https://a/og.jpg', alt: 'og', w: 0, h: 0 }, { src: 'https://a/l.jpg', alt: 'dup', w: 1600, h: 900 }];
    const fetched: string[] = [];
    const got = await pickPictures(found, (u: string) => (u.endsWith('l.jpg') ? held() : undefined), async (u: string) => { fetched.push(u); return held('image/jpeg', new Uint8Array(30_000).fill(u.length)); });
    expect(got.map((p) => p.src)).toEqual(['https://a/l.jpg', 'https://a/m.jpg', 'https://a/og.jpg']);
    expect(fetched).toEqual(['https://a/m.jpg', 'https://a/og.jpg']);
  });

  it('drops what is too small or too large in bytes, what is not a still photograph, and a copy of one it has', async () => {
    const found = ['tiny', 'huge', 'gif', 'a', 'b'].map((n) => ({ src: `https://a/${n}`, alt: n, w: 900, h: 700 }));
    const by: Record<string, ReturnType<typeof held>> = { tiny: held('image/jpeg', new Uint8Array(100)), huge: held('image/jpeg', new Uint8Array(2_000_000)), gif: held('image/gif'), a: held(), b: held() };
    const got = await pickPictures(found, (u: string) => by[u.slice(10)], async () => null);
    expect(got.map((p) => p.alt)).toEqual(['a']);
  });

  // Owner 12-10 (real phone): a team's official logo was dropped as too small, and a champagne shot was kept for a driver.
  it('keeps a small mark when it is asked for a logo, and puts what calls itself one first', async () => {
    const found = [{ src: 'https://a/photo.jpg', alt: 'McLaren garage', w: 1600, h: 900 }, { src: 'https://a/mark.png', alt: 'McLaren logo', w: 200, h: 120 }];
    const small = async () => held('image/png', new Uint8Array(900).fill(3));
    expect((await pickPictures(found, () => null, small)).map((p) => p.src)).toEqual([]);
    expect((await pickPictures(found, () => null, small, { kind: 'logo' })).map((p) => p.src)).toEqual(['https://a/mark.png']);
    const big = async (u: string) => held('image/jpeg', new Uint8Array(30_000).fill(u.length));
    expect((await pickPictures([...found, { src: 'https://a/other.jpg', alt: 'Team', w: 1000, h: 700 }], () => null, big, { kind: 'logo' })).map((p) => p.src)[0]).toBe('https://a/mark.png');
  });
  it('puts a face-on photograph of the person first, never a spray of champagne, and what names them before what does not', async () => {
    const found = [
      { src: 'https://a/podium.jpg', alt: 'Norris celebrates with champagne on the podium', w: 3000, h: 2000 },
      { src: 'https://a/wide.jpg', alt: 'McLaren at Monza', w: 2400, h: 1600 },
      { src: 'https://a/face.jpg', alt: 'Lando Norris portrait', w: 800, h: 1000 },
    ];
    const get = async (u: string) => held('image/jpeg', new Uint8Array(30_000).fill(u.charCodeAt(10)));
    const got = await pickPictures(found, () => null, get, { kind: 'portrait', about: 'Lando Norris' });
    expect(got.map((p) => p.src)).toEqual(['https://a/face.jpg', 'https://a/wide.jpg', 'https://a/podium.jpg']);
    // Asked for nothing, the order is the old one: the large first.
    expect((await pickPictures(found, () => null, get)).map((p) => p.src)[0]).toBe('https://a/podium.jpg');
  });
  it('tells the box what is wanted, and keeps the box\'s order when it was', async () => {
    const b = box([{ ok: true, outputs: [[seen('https://x.example/s.png', 200, 100, 'logo'), seen('https://x.example/l.jpg', 2000, 1000, 'big')]] }]);
    const got = await capture({ CSIDE: b.CSIDE }, 'r', ['https://x.example/'], { kind: 'logo', about: 'McLaren' });
    expect(b.asked[0]!.body.loads[0]!.steps).toEqual([{ pictures: { max: 6, kind: 'logo', about: 'McLaren' } }]);
    expect(got.map((p) => p.alt)).toEqual(['logo', 'big']);
  });

  it('reads a page only through its own network: capture is a step of C-Side, and the box wires it to what the browser received', () => {
    const server = at('cside/box/server.mjs');
    expect(server).toContain("import { FIND_JS, SCROLL_JS, pickPictures } from './pictures.mjs'");
    expect(server).toMatch(/page\.on\('response'/);
    // The step itself is handled, not only announced: a page's pictures are chosen and returned as the step's output.
    expect(server).toMatch(/else if \(s\.pictures\) \{[\s\S]*outputs\.push\(await pickPictures\(/);
  });

  it('is reached by the app through a service binding on staging and hermes, and not on production', () => {
    const toml = at('app-shell/wrangler.toml');
    for (const env of ['staging', 'hermes']) expect(toml).toMatch(new RegExp(`\\[\\[env\\.${env}\\.services\\]\\]\\s*\\nbinding = "CSIDE"\\s*\\nservice = "tiffin-cside"`));
    expect(toml.split('[env.staging]')[0]).not.toMatch(/CSIDE/);
  });
});
