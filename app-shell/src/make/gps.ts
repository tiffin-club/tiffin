/*
 * Where a photo was taken is taken out of it as it comes in (owner 2026-12-24), in place and to the same length, so the
 * way up a camera stored (Orientation), its colours and a file of many pictures stay as they were. EXIF is TIFF inside
 * any container (JPEG, PNG, WebP, AVIF): its GPS directory and the places it names are zeroed; XMP's GPS words are
 * blanked. Video is not read.
 */

const SIZE: Readonly<Record<number, number>> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
const GPS_IFD = 0x8825;

/** Zeroes the GPS directory of one TIFF block starting at `base`; false where there is none. */
function tiffAt(b: Uint8Array, base: number): boolean {
  const le = b[base] === 0x49, v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const has = (at: number, n: number): boolean => at >= base && at + n <= b.length;
  const u16 = (at: number): number => v.getUint16(at, le), u32 = (at: number): number => v.getUint32(at, le);
  const entries = (dir: number): number[] => (has(dir, 2) && u16(dir) <= 512 && has(dir + 2, u16(dir) * 12) ? Array.from({ length: u16(dir) }, (_, i) => dir + 2 + i * 12) : []);
  let found = false;
  // IFD0 and the thumbnail's after it.
  for (let dir = has(base + 4, 4) ? base + u32(base + 4) : 0, n = 0; dir > base && n < 4; n++) {
    const list = entries(dir);
    for (const e of list) {
      if (u16(e) !== GPS_IFD) continue;
      const gps = base + u32(e + 8), inside = entries(gps);
      if (!inside.length) continue;
      for (const g of inside) {
        const len = (SIZE[u16(g + 2)] ?? 0) * u32(g + 4), at = base + u32(g + 8);
        if (len > 4 && has(at, len)) b.fill(0, at, at + len);
      }
      // An empty directory: no entries, none next.
      b.fill(0, gps, Math.min(b.length, gps + 2 + inside.length * 12 + 4));
      found = true;
    }
    const next = dir + 2 + list.length * 12;
    dir = list.length && has(next, 4) && u32(next) ? base + u32(next) : 0;
  }
  return found;
}

const XMP = /(exif:GPS\w*\s*=\s*)(["'])(?:(?!\2)[\s\S])*\2|<(exif:GPS\w*)>[\s\S]*?<\/\3>/g;

function xmp(b: Uint8Array): boolean {
  let found = false;
  const text = new TextDecoder('latin1').decode(b);
  if (!text.includes('exif:GPS')) return false;
  for (const m of text.matchAll(XMP)) { b.fill(0x20, m.index, m.index + m[0].length); found = true; }
  return found;
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b: Uint8Array): number => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** A PNG's chunks each end in a check of their bytes: written again where they changed. */
function seal(b: Uint8Array): void {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let at = 8; at + 12 <= b.length;) {
    const len = v.getUint32(at), end = at + 8 + len;
    if (end + 4 > b.length) return;
    if (/^(?:eXIf|iTXt|tEXt)$/.test(String.fromCharCode(...b.subarray(at + 4, at + 8)))) v.setUint32(end, crc32(b.subarray(at + 4, end)));
    at = end + 4;
  }
}

/** Takes where it was taken out of a picture, in place. True where it held one. */
export function stripGps(b: Uint8Array): boolean {
  const png = b[0] === 0x89 && b[1] === 0x50, known = png || (b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x52 && b[1] === 0x49) || String.fromCharCode(...b.subarray(4, 8)) === 'ftyp';
  if (!known) return false;
  let found = false;
  for (const [first, second] of [[0x49, 0x2a], [0x4d, 0x00]] as const) {
    for (let at = b.indexOf(first); at >= 0 && at + 8 <= b.length; at = b.indexOf(first, at + 1)) {
      if (b[at + 1] === first && b[at + 2] === second && b[at + 3] === (first === 0x49 ? 0 : 0x2a) && tiffAt(b, at)) found = true;
    }
  }
  if (xmp(b)) found = true;
  if (found && png) seal(b);
  return found;
}

/** The same for every picture written into an html as a data: address, as it was sent. */
export function stripGpsInline(html: string): string {
  return html.replace(/(data:image\/(?:jpe?g|png|webp|avif);base64,)([A-Za-z0-9+/=]{100,})/g, (all, head: string, body: string) => {
    let bytes: Uint8Array;
    try { bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0)); } catch { return all; }
    if (!stripGps(bytes)) return all;
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return head + btoa(s);
  });
}
