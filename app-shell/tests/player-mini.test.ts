import { describe, expect, it } from 'vitest';
import { cornerOf, DOUBLE_MS, hangs, isDouble, pulledTo, small, stillPress, tuckOf, whole, type Place } from '../web/src/mini.js';
import { hem, lifted, restOf, swell } from '../web/src/cloth-shape.js';

/*
 * The player as an app in the app (owner 2026-12-20: "유튜브 누르면 바로 재생되어야함 … 커튼 꽉차게 베젤없게 핸들 필요없음 …
 * 미니앱으로 플로팅"; and "닫혔을때 한줄 위에 남기때문에 … 경험이 안좋아 … 유튜브 앱인앱으로"): it plays at the tap, full width
 * with no bezel or grip, and closes into a small floating window that goes on playing, carried to any corner.
 * Owner 2026-12-26: a press on the page under it closes it upward; the small window has a ✕ at its top right that ends it; slid to
 * a side it is not ended but put away there.
 */
const PHONE: Place = { W: 390, H: 844, on: 'small', big: false, safe: 44, keys: 0 }, WIDE: Place = { W: 1440, H: 900, on: 'side', big: true, safe: 0, keys: 0 };

describe('the small window', () => {
  it('goes to the corner nearest where it is let go', () => {
    expect(cornerOf(40, 100, 390, 844)).toBe('tl');
    expect(cornerOf(350, 100, 390, 844)).toBe('tr');
    expect(cornerOf(40, 700, 390, 844)).toBe('bl');
    expect(cornerOf(350, 700, 390, 844)).toBe('br');
  });
  it('is tucked away at a side it is slid more than about half past, and not ended', () => {
    expect(tuckOf({ left: 300, right: 476, width: 176 }, 390, 0)).toBe('r');
    expect(tuckOf({ left: -100, right: 76, width: 176 }, 390, 0)).toBe('l');
    expect(tuckOf({ left: 250, right: 426, width: 176 }, 390, 0)).toBeNull();
    // turned wide it reaches both sides nearly: the one it is past is the one
    expect(tuckOf({ left: 190, right: 556, width: 366 }, 390, 0)).toBe('r');
  });
  it('is tucked by a flick at the side it already reaches past, and by no other flick', () => {
    expect(tuckOf({ left: 240, right: 416, width: 176 }, 390, 0.6)).toBe('r');
    expect(tuckOf({ left: 240, right: 416, width: 176 }, 390, -0.6)).toBeNull();
    expect(tuckOf({ left: 120, right: 296, width: 176 }, 390, 0.9)).toBeNull();
  });
  it('tucked, comes out by a pull in or a flick in, and stays by less', () => {
    const at = (dx: number) => ({ left: 362 + dx, right: 538 + dx, width: 176 });
    expect(tuckOf(at(-30), 390, 0, { side: 'r', dx: -30 })).toBeNull();
    expect(tuckOf(at(-10), 390, -0.7, { side: 'r', dx: -10 })).toBeNull();
    expect(tuckOf(at(-10), 390, 0, { side: 'r', dx: -10 })).toBe('r');
    expect(tuckOf({ left: -120, right: 56, width: 176 }, 390, 0, { side: 'l', dx: 28 })).toBeNull();
    // carried across the whole screen and past the other side, it is tucked there
    expect(tuckOf({ left: -100, right: 76, width: 176 }, 390, 0, { side: 'r', dx: -462 })).toBe('l');
  });
  it('stands clear of the buttons at the top and of the row at the foot, over the keyboard while that is up', () => {
    const at = { corner: 'tr', wide: false, tuck: false } as const;
    expect(small(PHONE, 'film', 0, at)).toEqual([202, 104, 176, 99, 0, 16]);
    expect(small(WIDE, 'film', 0, at)).toEqual([1108, 96, 320, 180, 0, 16]);
    expect(small(PHONE, 'film', 0, { ...at, corner: 'bl' })).toEqual([12, 844 - 96 - 99, 176, 99, 0, 16]);
    expect(small({ ...PHONE, keys: 336 }, 'film', 0, { ...at, corner: 'br' })[1]).toBe(844 - 336 - 12 - 99);
  });
  it('turned wide it is the phone\'s width less its margins, held to 480 px on a larger screen', () => {
    expect(small(PHONE, 'film', 0, { corner: 'tl', wide: true, tuck: false }).slice(0, 3)).toEqual([12, 104, 366]);
    expect(small(WIDE, 'film', 0, { corner: 'tl', wide: true, tuck: false })[2]).toBe(480);
  });
  it('put away, 28 px of it stay in sight at its side', () => {
    expect(small(PHONE, 'film', 0, { corner: 'tr', wide: false, tuck: true })[0]).toBe(362);
    expect(small(PHONE, 'film', 0, { corner: 'tl', wide: false, tuck: true })[0]).toBe(28 - 176);
  });
  it('is two taps within DOUBLE_MS that turn it wide; one alone grows it back once that has passed', () => {
    expect(isDouble(1000, 1000 + DOUBLE_MS - 1)).toBe(true); expect(isDouble(1000, 1000 + DOUBLE_MS)).toBe(false); expect(isDouble(0, 5000)).toBe(false);
  });
});

describe('the cloth', () => {
  it('ends where a film ends on a phone, and hangs 60 px below one on a wide screen', () => {
    expect(hangs(PHONE, 'film', 0)).toEqual({ r: [0, 44, 390, 219, 0, 0], H: 263 });
    expect(hangs(WIDE, 'film', 0)).toEqual({ r: [272, 28, 896, 504, 0, 16], H: 592 });
    expect(hangs(PHONE, 'song', 152)).toEqual({ r: [20, 52, 350, 152, 0, 16], H: 236 });
  });
  it('is let go up past 72 px or faster than 500 px a second, and by no pull down', () => {
    expect(lifted(-73, 0)).toBe(true); expect(lifted(-20, -501)).toBe(true); expect(lifted(-70, -100)).toBe(false); expect(lifted(0, 900)).toBe(false);
  });
  it('a film pulled further down has the whole screen, pushed up its small window; from the whole screen either way is back', () => {
    expect([pulledTo(57, 0, false), pulledTo(10, 401, false), pulledTo(-71, 0, false), pulledTo(-10, -451, false), pulledTo(50, 100, false), pulledTo(-60, -400, false)]).toEqual(['full', 'full', 'small', 'small', null, null]);
    expect([pulledTo(61, 0, true), pulledTo(-61, 0, true), pulledTo(0, 460, true), pulledTo(40, 100, true)]).toEqual(['down', 'down', 'down', null]);
  });
  it('is flat under a film on a phone at rest, and bows elsewhere', () => {
    expect([restOf('film', 'small', 390), restOf('paste', 'small', 390), restOf('paste', 'side', 1440), restOf('film', 'side', 1440)]).toEqual([0, 14, 112, 44]);
    expect(hem(0, { H: 500, B: 40, S: 0, N: 5 })).toBe(500); expect(hem(1, { H: 500, B: 40, S: 0, N: 5 })).toBe(460);
  });
  it('starts softly and lands without going past', () => {
    const l = Array.from({ length: 101 }, (_, i) => swell(i / 100)); expect(l[0]).toBe(0); expect(l[100]).toBeCloseTo(1, 9);
    expect(l.every((x, i) => !i || x >= l[i - 1]!)).toBe(true);
  });
  it('is closed by a still press on what is under it, and by no drag, scroll or hold', () => {
    expect(stillPress(80, 3, -4)).toBe(true); expect(stillPress(80, 0, 14)).toBe(false); expect(stillPress(700, 0, 0)).toBe(false);
  });
  it('full, a film lies on its side on a phone held upright', () => {
    expect(whole(PHONE)[4]).toBe(90); expect(whole(PHONE).slice(2, 4)).toEqual([390 * 16 / 9, 390]); expect(whole(WIDE)).toEqual([0, 45, 1440, 810, 0, 0]);
  });
});
