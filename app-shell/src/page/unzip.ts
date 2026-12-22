import { crc32 } from './export.js';

/*
 * A zip read in the Worker, with no library: a built web app goes up as one zip of its folder (owner 12-21: a Vite or
 * three.js build has hundreds of files, and a tool call carries one). Read from its central directory, which holds the
 * true sizes even where a zip writes them after each file (flag bit 3, as macOS's Finder does); stored files are taken as
 * they are and deflated ones inflated by the runtime's own DecompressionStream. Every file is held to `max` bytes in all
 * as it inflates, whatever the zip claims, so a small zip cannot unfold past what a page may be.
 */

export type ZipError = { error: 'BAD_BUNDLE' | 'UPLOAD_TOO_BIG' };
export interface Entry { name: string; bytes: Uint8Array }

/** The most entries one zip may list: a page keeps at most PAGE_FILES_MAX files, and a build carries a few it leaves out. */
const ENTRIES_MAX = 5000;

/** The entries of a zip, in its order, directories left out; `keep` says which to inflate (the rest are listed, not read). */
export async function unzip(z: Uint8Array, max: number, keep: (name: string) => boolean = () => true): Promise<Entry[] | ZipError> {
  const v = new DataView(z.buffer, z.byteOffset, z.byteLength);
  // The end record: 22 bytes, and a comment of at most 64 KB after it.
  let end = -1;
  for (let i = z.length - 22; i >= Math.max(0, z.length - 22 - 0xffff); i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) return { error: 'BAD_BUNDLE' };
  const count = v.getUint16(end + 10, true), size = v.getUint32(end + 12, true), from = v.getUint32(end + 16, true);
  // A zip64 (0xffff entries, 0xffffffff offsets) is larger than any page may be.
  if (count === 0xffff || from === 0xffffffff || count > ENTRIES_MAX || from + size > end) return { error: 'BAD_BUNDLE' };
  const out: Entry[] = [];
  let at = from, total = 0;
  const utf8 = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (at + 46 > end || v.getUint32(at, true) !== 0x02014b50) return { error: 'BAD_BUNDLE' };
    const flags = v.getUint16(at + 8, true), method = v.getUint16(at + 10, true), crc = v.getUint32(at + 16, true);
    const packed = v.getUint32(at + 20, true), full = v.getUint32(at + 24, true);
    const nameLen = v.getUint16(at + 28, true), extraLen = v.getUint16(at + 30, true), noteLen = v.getUint16(at + 32, true), local = v.getUint32(at + 42, true);
    const name = utf8.decode(z.subarray(at + 46, at + 46 + nameLen)).replace(/\\/g, '/');
    at += 46 + nameLen + extraLen + noteLen;
    if (name.endsWith('/')) continue;
    if (!keep(name)) { out.push({ name, bytes: new Uint8Array(0) }); continue; }
    // Locked files, and any way of packing but stored (0) and deflated (8), are not read.
    if (flags & 1 || (method !== 0 && method !== 8) || local + 30 > z.length || v.getUint32(local, true) !== 0x04034b50) return { error: 'BAD_BUNDLE' };
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    if (start + packed > z.length) return { error: 'BAD_BUNDLE' };
    if ((total += full) > max) return { error: 'UPLOAD_TOO_BIG' };
    const body = z.subarray(start, start + packed);
    const bytes = method === 0 ? body.slice() : await inflate(body, full);
    if (!bytes) return { error: full > max ? 'UPLOAD_TOO_BIG' : 'BAD_BUNDLE' };
    if (bytes.length !== full || crc32(bytes) !== crc) return { error: 'BAD_BUNDLE' };
    out.push({ name, bytes });
  }
  return out;
}

/** A deflated body inflated, never past `limit` bytes (its stated size): null when it is broken or would go past. */
async function inflate(body: Uint8Array, limit: number): Promise<Uint8Array | null> {
  const reader = new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const parts: Uint8Array[] = [];
  let n = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((n += value.length) > limit) { await reader.cancel().catch(() => undefined); return null; }
      parts.push(value);
    }
  } catch { return null; }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** What a zip holds that is not the app: the Mac's resource forks, hidden files, and folders' own entries. */
const JUNK = /(^|\/)(__MACOSX\/|\.[^/]*$)/;

/**
 * A built folder's zip as a page: its index.html (the shallowest one; `zip -r site.zip dist` puts it under dist/) as the
 * html, and every file beside and below it as the page's own files, by its path from there. A file under assets/ is named
 * as the page asks for it there (assets/x.js is x.js, served at /play/<id>/assets/x.js). A file of a kind a page may not
 * carry (`kindOf`: a source map, a favicon) is left out and named, never refused: the app plays without it.
 */
export async function unpack(z: Uint8Array, max: number, kindOf: (name: string) => string | null): Promise<{ html: string; assets: { name: string; bytes: Uint8Array }[]; left: string[] } | ZipError> {
  // Listed first, read nothing, to find the root; then read only what the page keeps.
  const listed = await unzip(z, max, () => false);
  if ('error' in listed) return listed;
  const names = listed.map((e) => e.name).filter((n) => !JUNK.test(n));
  if (names.some((n) => n.startsWith('/') || n.split('/').includes('..'))) return { error: 'BAD_BUNDLE' };
  const index = names.filter((n) => /(^|\/)index\.html$/i.test(n)).sort((a, b) => a.split('/').length - b.split('/').length)[0];
  if (index === undefined) return { error: 'BAD_BUNDLE' };
  const root = index.slice(0, index.length - 'index.html'.length);
  const nameOf = (n: string): string => n.slice(root.length).replace(/^assets\//, '');
  const kept = (n: string): boolean => n === index || (n.startsWith(root) && !JUNK.test(n) && kindOf(nameOf(n)) !== null);
  const read = await unzip(z, max, kept);
  if ('error' in read) return read;
  const html = new TextDecoder().decode(read.find((e) => e.name === index)!.bytes);
  const assets = read.filter((e) => e.name !== index && kept(e.name)).map((e) => ({ name: nameOf(e.name), bytes: e.bytes }));
  const left = names.filter((n) => n !== index && !kept(n)).map((n) => n.slice(n.startsWith(root) ? root.length : 0));
  return { html, assets, left };
}
