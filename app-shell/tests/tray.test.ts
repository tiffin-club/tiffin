import { expect, it } from 'vitest';
import { TRAY, trayKeys } from '../web/src/tray.js';

const at = (k: ReturnType<typeof trayKeys>, t: { x: number; y: number; w: number; h: number }, i: number): number[] => { const [a, r, b, l] = k.glass[i]!.inset.split(' ').map(parseFloat) as [number, number, number, number], y = parseFloat(k.box[i]!.transform.slice(11)); return [t.x + l, t.y + a + y, t.w - l - r, t.h - a - b]; };
const phone = { x: 16, y: 476, w: 358, h: 272 }, button = { x: 19, y: 760, w: 56, h: 56 };
it('begins as the button and stands as the tray, in 27 steps over 520 ms, back in 220', () => {
  const k = trayKeys(phone, button); expect([k.box.length, TRAY.ms, TRAY.back]).toEqual([27, 520, 220]);
  expect(at(k, phone, 0)).toEqual([19, 760, 56, 56]); expect(at(k, phone, 26)).toEqual([16, 476, 358, 272]);
});
it('rises first, then widens, then grows tall, and is never past the tray', () => {
  const k = trayKeys(phone, button), [x, y, w, h] = at(k, phone, 5.5 | 0) as [number, number, number, number];
  expect(y).toBeLessThan(740); expect(w).toBeGreaterThan(80); expect(w).toBeLessThan(200); expect(h).toBeLessThan(60); expect(x).toBeLessThan(19);
  for (let i = 0; i <= 26; i++) { const s = at(k, phone, i); expect(s[2]).toBeLessThanOrEqual(358); expect(s[3]).toBeLessThanOrEqual(272); }
});
it('under its button it goes the same way, down', () => {
  const t = { x: 500, y: 92, w: 440, h: 272 }, b = { x: 548, y: 28, w: 52, h: 52 }, k = trayKeys(t, b);
  expect(at(k, t, 0)).toEqual([548, 28, 52, 52]); expect(at(k, t, 26)).toEqual([500, 92, 440, 272]);
});
