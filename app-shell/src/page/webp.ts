/*
 * An animated WebP from its frames (developers.google.com/speed/webp/docs/riff_container). C-Side's browser draws and
 * compresses each frame (loop.ts); putting them in one file is only chunks one after another, so no encoder is needed here.
 */
const u24 = (n: number): number[] => [n & 255, (n >> 8) & 255, (n >> 16) & 255];
const u32 = (n: number): number[] => [...u24(n), (n >>> 24) & 255];
const ascii = (s: string): number[] => [...s].map((c) => c.charCodeAt(0));

/** A still WebP's picture chunks (its VP8 or VP8L data, with ALPH before it where it has one), each padded; null for anything else. */
function pictureOf(b: Uint8Array): Uint8Array | null {
  const name = (i: number): string => String.fromCharCode(...b.subarray(i, i + 4));
  if (b.length < 20 || name(0) !== 'RIFF' || name(8) !== 'WEBP') return null;
  const kept: Uint8Array[] = [];
  let drawn = false;
  for (let i = 12; i + 8 <= b.length;) {
    const size = (b[i + 4]! | (b[i + 5]! << 8) | (b[i + 6]! << 16)) + b[i + 7]! * 0x1000000, end = i + 8 + size + (size & 1);
    if (i + 8 + size > b.length) return null;
    if (/^(ALPH|VP8 |VP8L)$/.test(name(i))) { const c = new Uint8Array(end - i); c.set(b.subarray(i, Math.min(end, b.length))); kept.push(c); drawn ||= name(i) !== 'ALPH'; }
    i = end;
  }
  return drawn ? joined(kept) : null;
}
function joined(parts: (Uint8Array | number[])[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** The frames, each a still WebP of `w` by `h`, played `ms` apart without end; null where one of them is not such a file. */
export function animated(frames: readonly Uint8Array[], w: number, h: number, ms: number): Uint8Array | null {
  const pictures = frames.map(pictureOf);
  if (!pictures.length || pictures.some((p) => !p)) return null;
  const chunk = (name: string, body: number[], data?: Uint8Array): (Uint8Array | number[])[] => [ascii(name), u32(body.length + (data?.length ?? 0)), body, ...(data ? [data] : [])];
  const body = joined([
    ascii('WEBP'),
    ...chunk('VP8X', [0x02, 0, 0, 0, ...u24(w - 1), ...u24(h - 1)]),
    ...chunk('ANIM', [0, 0, 0, 255, 0, 0]),
    // Each frame covers the whole picture and takes the last one's place, with no blending.
    ...pictures.flatMap((p) => chunk('ANMF', [...u24(0), ...u24(0), ...u24(w - 1), ...u24(h - 1), ...u24(ms), 0x02], p!)),
  ]);
  return joined([ascii('RIFF'), u32(body.length), body]);
}
