import { filesOf } from './page.mjs';

/*
 * What the box takes in. A request without files of its own, or with a few, is JSON, its files in base64. A page's whole
 * files come raw (RAW): base64 made them a third bigger and the app hold them twice, so a page of 17 MB was refused here,
 * and one that tiffin keeps (30 MB, app-shell src/page/bundle.ts) was never seen played. Raw is a 4-byte length (big
 * endian), that many bytes of JSON ({ page, loads, files: [{ name, type, size }] }), then each file's bytes in that order.
 */
export const RAW = 'application/x-tiffin-look';
export const MAX_JSON = 24_000_000;
/** A page at tiffin's 30 MB, with what the look adds to its html (its libraries written in) and the JSON's quoting. */
export const MAX_RAW = 48_000_000;

export const isRaw = (type) => String(type ?? '').split(';')[0].trim().toLowerCase() === RAW;
export const maxOf = (type) => (isRaw(type) ? MAX_RAW : MAX_JSON);

/** A request's JSON and the page's files, as page.mjs ownFile reads them. A raw body cut short or too long throws. */
export function readBody(type, buf) {
  if (!isRaw(type)) { const body = JSON.parse(buf.toString('utf8')); return { body, files: filesOf(body?.files) }; }
  const end = buf.length >= 4 ? 4 + buf.readUInt32BE(0) : Infinity;
  if (end > buf.length) throw new Error('raw body: cut short');
  const body = JSON.parse(buf.toString('utf8', 4, end)), files = new Map();
  let at = end;
  for (const f of Array.isArray(body?.files) ? body.files : []) {
    if (typeof f?.name !== 'string' || !Number.isInteger(f.size) || f.size < 0) throw new Error('raw body: a file without a name or a size');
    files.set(f.name, { type: typeof f.type === 'string' && f.type ? f.type : 'application/octet-stream', body: buf.subarray(at, at += f.size) });
  }
  if (at !== buf.length) throw new Error(`raw body: ${buf.length} bytes where its files say ${at}`);
  return { body, files };
}
