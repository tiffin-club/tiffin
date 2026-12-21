/*
 * A page exported as it was sent (the platform's promise: an upload can be taken out whole at any time, and deleted).
 * One zip, stored without compression: index.html as the maker sent it (`sent.html` where tiffin changed it on the way
 * in: its /assets/ paths, data: pictures taken out), every file of assets/, and data.json. Its owner's alone.
 */

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export const crc32 = (b: Uint8Array): number => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** A zip of these files, each stored as it is (method 0). */
export function zip(files: { name: string; bytes: Uint8Array }[], now = new Date()): Uint8Array {
  const enc = new TextEncoder(), parts: Uint8Array[] = [], central: Uint8Array[] = [];
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  let at = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.bytes), n = f.bytes.length;
    const head = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, time, 2], [12, date, 2], [14, crc, 4], [18, n, 4], [22, n, 4], [26, name.length, 2], [28, 0, 2]]
      .forEach(([o, v, w]) => (w === 4 ? head.setUint32(o!, v!, true) : head.setUint16(o!, v!, true)));
    const dir = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, time, 2], [14, date, 2], [16, crc, 4], [20, n, 4], [24, n, 4], [28, name.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, at, 4]]
      .forEach(([o, v, w]) => (w === 4 ? dir.setUint32(o!, v!, true) : dir.setUint16(o!, v!, true)));
    parts.push(new Uint8Array(head.buffer), name, f.bytes);
    central.push(new Uint8Array(dir.buffer), name);
    at += 30 + name.length + n;
  }
  const size = central.reduce((s, c) => s + c.length, 0), end = new DataView(new ArrayBuffer(22));
  [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, files.length, 2], [10, files.length, 2], [12, size, 4], [16, at, 4], [20, 0, 2]]
    .forEach(([o, v, w]) => (w === 4 ? end.setUint32(o!, v!, true) : end.setUint16(o!, v!, true)));
  const all = [...parts, ...central, new Uint8Array(end.buffer)], out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of all) { out.set(p, o); o += p.length; }
  return out;
}

/** The page's files as it was sent, for its zip: null when it has no html. */
export async function sentFiles(r2: R2Bucket, id: string): Promise<{ name: string; bytes: Uint8Array }[] | null> {
  const bytesOf = async (k: string): Promise<Uint8Array | null> => { const o = await r2.get(k); return o ? new Uint8Array(await o.arrayBuffer()) : null; };
  const html = (await bytesOf(`pages/${id}/sent.html`)) ?? (await bytesOf(`pages/${id}/index.html`));
  if (!html) return null;
  const files = [{ name: 'index.html', bytes: html }];
  for (let cursor: string | undefined, more = true; more;) {
    const l = await r2.list({ prefix: `pages/${id}/assets/`, ...(cursor ? { cursor } : {}) });
    for (const o of l.objects) { const b = await bytesOf(o.key); if (b) files.push({ name: o.key.slice(`pages/${id}/`.length), bytes: b }); }
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  const data = await bytesOf(`pages/${id}/data.json`);
  if (data && new TextDecoder().decode(data) !== 'null') files.push({ name: 'data.json', bytes: data });
  return files;
}

/** A file name for the zip, from the page's title. */
export const zipName = (title: string): string => (title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'page') + '.zip';
