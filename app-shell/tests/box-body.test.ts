import { describe, expect, it } from 'vitest';
import { MAX_RAW, RAW as BOX_RAW } from '../../cside/box/body.mjs';
import { boxBody, bytesOf, RAW, RAW_MAX, sizeOf, type LookFile } from '../src/make/box.js';
import { lookKey } from '../src/make/looks.js';
import { filesOf } from '../src/page/covers.js';
import { sentTo } from './box.js';

/*
 * A page's files go to the box raw (cside/box/body.mjs), one at a time: a page past about 17 MB was refused by the box
 * for the base64 they came in and went up unseen, with nothing kept that said so (staging 12-24: 3 of 32 in the Lounge).
 */
const text = (s: string): Uint8Array => new TextEncoder().encode(s);

describe('what a request to the box carries', () => {
  it('is read by the box as it was sent: the bytes, the names, the types, an empty file among them', async () => {
    expect([RAW, RAW_MAX]).toEqual([BOX_RAW, MAX_RAW]);
    const files: LookFile[] = [
      { name: 'img/a.webp', bytes: new Uint8Array([0, 255, 13]) },
      { name: 'empty.txt', type: 'text/plain', bytes: new Uint8Array(0) },
      { name: 'late.js', type: 'text/javascript', size: 6, read: async () => text('티핀') },
      { name: 'old.png', base64: 'aGk=' },
    ];
    const { type, body } = boxBody({ page: '<p>한글', loads: [{ steps: [] }] }, files);
    const got = await sentTo({ headers: { 'content-type': type }, body });
    expect(got.page).toBe('<p>한글');
    expect(got.loads).toHaveLength(1);
    expect(got.files).toEqual([
      { name: 'img/a.webp', type: 'image/webp', base64: 'AP8N' }, { name: 'empty.txt', type: 'text/plain', base64: '' },
      { name: 'late.js', type: 'text/javascript', base64: Buffer.from('티핀').toString('base64') }, { name: 'old.png', type: 'image/png', base64: 'aGk=' },
    ]);
  });

  it('holds one file at a time: the next is read only when the box takes the one before', async () => {
    const read: number[] = [];
    const files = [0, 1, 2, 3].map((i): LookFile => ({ name: `${i}.bin`, size: 10, read: async () => { read.push(i); return new Uint8Array(10); } }));
    const r = (boxBody({ loads: [] }, files).body as ReadableStream<Uint8Array>).getReader();
    await r.read();
    await new Promise((d) => setTimeout(d, 5));
    expect(read.length).toBeLessThanOrEqual(1);
    await r.read(); await r.read();
    await new Promise((d) => setTimeout(d, 5));
    expect(read.length).toBeLessThanOrEqual(3);
    await r.cancel();
  });

  it('fails where a file changed since it was listed, rather than give the box its neighbour\'s bytes', async () => {
    const { type, body } = boxBody({ loads: [] }, [{ name: 'a', size: 4, read: async () => new Uint8Array(3) }]);
    await expect(sentTo({ headers: { 'content-type': type }, body })).rejects.toThrow(/3 bytes where 4/);
  });

  it('is JSON, as before, for the few pictures the house made and for no files at all', () => {
    expect(boxBody({ loads: [] }).type).toBe('application/json');
    expect(JSON.parse(boxBody({ loads: [] }, [{ name: 'p.png', base64: 'aGk=' }]).body as string)).toEqual({ loads: [], files: [{ name: 'p.png', type: 'image/png', base64: 'aGk=' }] });
    expect(['aGk=', 'aGkh', ''].map((base64) => sizeOf({ name: 'x', base64 }))).toEqual([2, 3, 0]);
  });

  it('is the same look for the same bytes, however they came', async () => {
    const bytes = text('hello'), base64 = Buffer.from(bytes).toString('base64');
    const [a, b, c, other] = await Promise.all([[{ name: 'x', bytes }], [{ name: 'x', base64 }], [{ name: 'x', size: 5, read: async () => bytes }], [{ name: 'y', bytes }]].map((f) => lookKey('<p>', f as LookFile[])));
    expect([b, c]).toEqual([a, a]);
    expect(other).not.toBe(a);
  });

  it('lists every file a kept page has, past one listing of R2, and reads none until it is sent', async () => {
    let reads = 0;
    const page = (i: number): R2Object => ({ key: `pages/p1/assets/f/${i}.png`, size: 2, httpMetadata: { contentType: 'image/png' } }) as unknown as R2Object;
    const r2 = { list: async (o: R2ListOptions) => (o.cursor ? { objects: [page(2), { ...page(3), key: 'pages/p1/assets/look-1.jpg' }], truncated: false } : { objects: [page(0), page(1)], truncated: true, cursor: 'c' }), get: async () => { reads++; return { arrayBuffer: async () => text('hi').buffer }; } } as unknown as R2Bucket;
    const files = await filesOf(r2, 'p1');
    expect(files.map((f) => [f.name, f.type, sizeOf(f)])).toEqual([0, 1, 2].map((i) => [`f/${i}.png`, 'image/png', 2]));
    expect(reads).toBe(0);
    expect(await bytesOf(files[0]!)).toEqual(text('hi'));
  });
});
