import { describe, expect, it } from 'vitest';
import { stripGps, stripGpsInline } from '../src/make/gps.js';
import { floorPage } from './floor.js';
import { twinWorld } from './twin-world.js';

const LAT = 'PLACE-OF-HOME-37.5';
/** A little-endian TIFF: IFD0 with Orientation and the GPS pointer, then a GPS directory with one value outside it. */
function tiff(): number[] {
  const u16 = (n: number): number[] => [n & 255, n >> 8], u32 = (n: number): number[] => [...u16(n & 65535), ...u16(n >>> 16)];
  const head = [0x49, 0x49, 0x2a, 0, ...u32(8)];
  const ifd0 = [...u16(2), ...u16(0x0112), ...u16(3), ...u32(1), ...u32(6), ...u16(0x8825), ...u16(4), ...u32(1), ...u32(38), ...u32(0)];
  const gps = [...u16(1), ...u16(2), ...u16(2), ...u32(LAT.length), ...u32(56), ...u32(0)];
  return [...head, ...ifd0, ...gps, ...Buffer.from(LAT)];
}
const jpeg = (): Uint8Array => {
  const exif = [...Buffer.from('Exif\0\0'), ...tiff()];
  const xmp = [...Buffer.from('http://ns.adobe.com/xap/1.0/\0<x exif:GPSLatitude="37,30N"><exif:GPSLongitude>127,0E</exif:GPSLongitude></x>')];
  const seg = (b: number[]): number[] => [0xff, 0xe1, (b.length + 2) >> 8, (b.length + 2) & 255, ...b];
  return Uint8Array.from([0xff, 0xd8, ...seg(exif), ...seg(xmp), 0xff, 0xd9]);
};
const words = (b: Uint8Array): string => Buffer.from(b).toString('latin1');

describe('a photo loses where it was taken and nothing else', () => {
  it('blanks the GPS directory and XMP in place, and keeps the way up', () => {
    const b = jpeg(), n = b.length;
    expect(stripGps(b)).toBe(true);
    expect(b.length).toBe(n);
    expect(words(b)).not.toMatch(/PLACE|37,30N|127,0E/);
    expect([...b].join()).toContain([0x12, 1, 3, 0, 1, 0, 0, 0, 6].join());
    expect(stripGps(b)).toBe(false);
  });
  it('reaches a picture written into the html', () => {
    const html = `<img src="data:image/jpeg;base64,${Buffer.from(jpeg()).toString('base64')}">`;
    expect(Buffer.from(stripGpsInline(html).split('base64,')[1]!.slice(0, -2), 'base64').toString('latin1')).not.toContain('PLACE');
  });
  it('a published page keeps no place, in its files or as sent', async () => {
    const w = await twinWorld(), b64 = Buffer.from(jpeg()).toString('base64');
    const out = await w.tool('staging', 'publish_page', { subject: 'S', title: 'T', html: floorPage(`<img src="a.jpg"><img src="data:image/jpeg;base64,${b64}">`), assets: [{ name: 'a.jpg', base64: b64 }] });
    const id = (out.structured as { page: string }).page;
    const kept = [...w.store.kept.keys()].filter((k) => k.startsWith(`pages/${id}/`));
    expect(kept.length).toBeGreaterThan(2);
    for (const k of kept) {
      const t = w.store.text(k);
      expect(t).not.toContain('PLACE');
      for (const m of t.matchAll(/base64,([A-Za-z0-9+/=]+)/g)) expect(Buffer.from(m[1]!, 'base64').toString('latin1')).not.toContain('PLACE');
    }
  });
});
