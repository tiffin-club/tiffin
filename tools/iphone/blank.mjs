// Whether an iPhone capture shows nothing under its header: one colour, and nothing drawn on it, from below the header to above the bottom bar.
// Usage: node tools/iphone/blank.mjs <dir>... (every *.png under them; exits 1 if any is blank).
import { inflateSync } from 'node:zlib';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** RGBA rows of an 8-bit, non-interlaced RGB or RGBA PNG (what the capture writes). */
function pixels(png) {
  let at = 8, w = 0, h = 0, type = 0;
  const idat = [];
  while (at < png.length) {
    const len = png.readUInt32BE(at), kind = png.toString('ascii', at + 4, at + 8), data = png.subarray(at + 8, at + 8 + len);
    if (kind === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4); type = data[9];
      if (data[8] !== 8 || (type !== 2 && type !== 6) || data[12] !== 0) throw new Error('blank: only 8-bit RGB/RGBA PNGs');
    } else if (kind === 'IDAT') idat.push(data);
    at += 12 + len;
  }
  const bpp = type === 6 ? 4 : 3, stride = w * bpp, raw = inflateSync(Buffer.concat(idat)), out = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), o = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[o + x - bpp] : 0, b = y ? out[o - stride + x] : 0, c = x >= bpp && y ? out[o - stride + x - bpp] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0;
      out[o + x] = (row[x] + pred) & 255;
    }
  }
  return { w, h, bpp, out };
}

/** The least hard steps that are something drawn: a short title has over two thousand on the smallest class, a small spinner a few hundred. */
const DRAWN = 1000;

/**
 * Blank: between 15% and 80% of the height, under 1% of the pixels differ from the first one there, and nothing is drawn on
 * them either. A work may open on a dark stage with one small title, under 1% of a wide screen (the Duo, 12-23): what is
 * drawn has edges, a hard step from one pixel to the next, where an empty stage has none.
 */
export function blank(png) {
  const { w, h, bpp, out } = pixels(png);
  const top = Math.floor(h * 0.15), bottom = Math.floor(h * 0.8), first = top * w * bpp;
  const apart = (i, j) => Math.abs(out[i] - out[j]) + Math.abs(out[i + 1] - out[j + 1]) + Math.abs(out[i + 2] - out[j + 2]);
  let off = 0, steps = 0;
  for (let i = first; i < bottom * w * bpp; i += bpp) {
    if (apart(i, first) > 12) off++;
    if (i % (w * bpp) && apart(i, i - bpp) > 60) steps++;
  }
  return off < (bottom - top) * w * 0.01 && steps < DRAWN;
}

const pngs = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? pngs(p) : n.endsWith('.png') ? [p] : []; });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let rc = 0;
  for (const p of process.argv.slice(2).flatMap(pngs)) {
    const b = blank(readFileSync(p));
    console.log(`${b ? 'FAIL' : 'PASS'} ${p}${b ? ': nothing painted under the header' : ''}`);
    if (b) rc = 1;
  }
  process.exit(rc);
}
