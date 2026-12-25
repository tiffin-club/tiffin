import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { FRAME } from '../src/connector/frame.js';
import { phoneRelay, type Phone } from '../web/src/phone.js';
import { PICTURES_BYTES, PICTURES_MAX, WORDS_MAX, type Shared } from '../web/src/share.js';

/*
 * What of the phone a page has held on for it (web/src/phone.ts; the bridge's Devices): the one page played in Focus, while
 * nothing covers it and the app is in sight, and nothing of it is left on after. In a browser: tests/phone.e2e.mjs.
 */
const LINK = 'https://app.tiffin.club/?p=pg_a';
const soon = () => new Promise((r) => setTimeout(r));
/** A phone whose screen locks are counted. `lock`: what the browser says to each ask. */
function phone(lock: (() => Promise<void>) | null = async () => undefined, more: object = {}) {
  const seen = Object.assign(new EventTarget(), { hidden: false }), locks: (EventTarget & { on: boolean })[] = [], got: Record<string, unknown>[] = [], clock = { now: 0, calm: false };
  const request = async () => {
    await lock!();
    const l = Object.assign(new EventTarget(), { on: true, release: async () => { if (l.on) { l.on = false; l.dispatchEvent(new Event('release')); } } });
    locks.push(l); return l;
  };
  const d = phoneRelay({ document: seen, navigator: { ...(lock ? { wakeLock: { request } } : {}), ...more }, performance: { now: () => clock.now }, matchMedia: () => ({ matches: clock.calm }) } as unknown as Phone, (m) => got.push(m as Record<string, unknown>), () => LINK);
  return {
    d, got, locks, clock, on: () => locks.filter((l) => l.on).length,
    sight: (yes: boolean) => { seen.hidden = !yes; seen.dispatchEvent(new Event('visibilitychange')); }, hide: () => { seen.hidden = true; },
    want: (on = true, doc = 'a') => d.heard({ doc, of: 'awake', on }),
  };
}

describe('the app\'s side of the devices', () => {
  it('keeps the screen on for the page in Focus that asked, once, and for none out of it', async () => {
    const p = phone(); p.want(); await soon(); expect(p.locks).toHaveLength(0);
    p.d.play('pg_a'); await soon(); expect(p.locks).toHaveLength(0);
    p.want(); p.want(); await soon(); expect(p.on()).toBe(1); expect(p.locks).toHaveLength(1);
    p.want(false); expect(p.on()).toBe(0); expect(p.got).toEqual([]);
  });
  it('lets go under a sheet or the pause menu and out of sight, and takes it again after, unasked', async () => {
    const p = phone(); p.d.play('pg_a'); p.want(); await soon();
    p.d.hold(true); expect(p.on()).toBe(0); p.sight(false); p.d.hold(false); await soon(); expect(p.on()).toBe(0);
    p.sight(true); await soon(); expect(p.on()).toBe(1); expect(p.got).toEqual([]);
  });
  it('ends with the document that asked: loaded again or gone, nothing is left on, and a late goodbye ends nothing of the next', async () => {
    const p = phone(); p.d.play('pg_a'); p.want(); await soon();
    p.d.heard({ doc: 'b' }); expect(p.on()).toBe(0); p.want(true, 'b'); await soon(); expect(p.on()).toBe(1);
    p.d.heard({ doc: 'a', of: 'gone' }); expect(p.on()).toBe(1); p.d.heard({ doc: 'b', of: 'gone' }); expect(p.on()).toBe(0);
    p.sight(false); p.sight(true); await soon(); expect(p.on()).toBe(0);
  });
  it('leaves nothing on for the next page, out of Focus, or for the same page loaded again', async () => {
    const p = phone(); p.d.play('pg_a'); p.want(); await soon();
    p.d.play('pg_b'); await soon(); expect(p.on()).toBe(0);
    p.want(true, 'b'); await soon(); p.d.heard({ doc: 'b2', of: 'awake', on: false }); await soon(); expect(p.on()).toBe(0);
    p.want(true, 'b2'); await soon(); expect(p.on()).toBe(1); p.d.anew(); await soon(); expect(p.on()).toBe(0);
    p.want(true, 'b3'); await soon(); p.d.play(null); expect(p.on()).toBe(0); p.sight(false); p.sight(true); await soon(); expect(p.on()).toBe(0);
  });
  it('turns off what comes after the page has gone', async () => {
    let yes = (): void => undefined;
    const p = phone(() => new Promise((r) => { yes = r; })); p.d.play('pg_a'); p.want(); await soon();
    p.d.play(null); yes(); await soon(); expect(p.locks).toHaveLength(1); expect(p.on()).toBe(0);
  });
  it('says so once where the phone would not, has none, or let it go, and does not ask it again by itself', async () => {
    for (const lock of [null, () => Promise.reject(new Error('low battery'))]) {
      const p = phone(lock); p.d.play('pg_a'); p.want(); await soon(); p.d.hold(true); p.d.hold(false); await soon();
      expect(p.got).toEqual([{ tiffin: 'device', of: 'awake', off: true }]);
    }
    const p = phone(); p.d.play('pg_a'); p.want(); await soon(); p.locks[0]!.dispatchEvent(new Event('release'));
    expect(p.got).toEqual([{ tiffin: 'device', of: 'awake', off: true }]);
  });
  it('takes a lock let go as the app is put away for a pause: it comes back', async () => {
    const p = phone(); p.d.play('pg_a'); p.want(); await soon();
    p.hide(); p.locks[0]!.dispatchEvent(new Event('release')); expect(p.got).toEqual([]);
    p.sight(true); await soon(); expect(p.locks).toHaveLength(2);
  });
  it('knows no device but its own', async () => {
    const p = phone(); p.d.play('pg_a');
    for (const of of ['bluetooth', 'constructor', undefined]) p.d.heard({ doc: 'a', of, on: true });
    await soon(); expect([p.locks.length, p.got.length]).toEqual([0, 0]);
  });
});

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2], JPG = [0xff, 0xd8, 0xff, 0xe0], WEBP = [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50];
const pic = (b: number[], name = 'card.png') => ({ name, bytes: new Uint8Array(b).buffer });
/** A phone that shares and copies, where the person has just tapped. */
function hand(more: object = {}) {
  const shared: Shared[] = [], copied: string[] = [], userActivation = { isActive: true };
  const p = phone(undefined, { userActivation, share: async (w: Shared) => { shared.push(w); }, canShare: () => true, clipboard: { writeText: async (t: string) => { copied.push(t); } }, ...more });
  p.d.play('pg_a');
  return { ...p, shared, copied, tap: (on: boolean) => { userActivation.isActive = on; }, ask: async (m: object) => { p.got.length = 0; p.d.heard({ doc: 'a', n: 1, ...m }); await soon(); return p.got.at(-1); } };
}
const NO = (error: string) => ({ tiffin: 'device', n: 1, ok: false, error }), YES = { tiffin: 'device', n: 1, ok: true };

describe('what a page shares and copies', () => {
  it('goes to the share sheet in the tap itself, with pictures named for what they are', async () => {
    const h = hand(); h.d.heard({ doc: 'a', n: 1, of: 'share', title: 'Score', text: '42', url: 'https://example.com/a' }); expect(h.shared).toHaveLength(1);
    expect(await h.ask({ of: 'share', files: [pic(PNG, '../my card.html'), pic(JPG, ''), pic(WEBP, 'a.exe')] })).toEqual(YES);
    expect(h.shared[1]!.files!.map((f) => [f.name, f.type])).toEqual([['my card.png', 'image/png'], ['picture-2.jpg', 'image/jpeg'], ['a.webp', 'image/webp']]);
  });
  it('turns away what is no picture, too many, too large, too long, or no https link', async () => {
    const h = hand(), big = { name: 'a', bytes: new ArrayBuffer(PICTURES_BYTES + 1) };
    for (const m of [{ files: [pic([0x3c, 0x73, 0x76, 0x67], 'a.png')] }, { files: Array(PICTURES_MAX + 1).fill(pic(PNG)) }, { files: [big] }, { files: [{ name: 'a.png' }] }, { text: 'a'.repeat(WORDS_MAX + 1) }, { text: 5 }, { url: 'javascript:alert(1)' }, { url: 'http://example.com' }, {}]) expect(await h.ask({ of: 'share', ...m })).toEqual(NO('TypeError'));
    expect(h.shared).toEqual([]);
  });
  it('gives the page\'s own link where the page gave its frame\'s address', async () => {
    const h = hand(), frame = 'https://app.tiffin.club/play/pg_a?tfsafe=1,2,3,4';
    await h.ask({ of: 'share', url: frame }); await h.ask({ of: 'copy', text: frame }); await h.ask({ of: 'copy', text: `Look: 42` });
    expect([h.shared[0]!.url, ...h.copied]).toEqual([LINK, LINK, 'Look: 42']);
  });
  it('does neither without a tap, under a menu, out of sight or out of Focus', async () => {
    const h = hand(), both = async () => [await h.ask({ of: 'share', text: 'a' }), await h.ask({ of: 'copy', text: 'a' })], no = [NO('NotAllowedError'), NO('NotAllowedError')];
    h.tap(false); expect(await both()).toEqual(no); h.tap(true);
    h.d.hold(true); expect(await both()).toEqual(no); h.d.hold(false);
    h.hide(); expect(await both()).toEqual(no); h.sight(true);
    h.d.play(null); expect(await both()).toEqual([undefined, undefined]); expect([h.shared, h.copied]).toEqual([[], []]);
  });
  it('tells the page why not by the browser\'s own name, and nothing to the page after it', async () => {
    const shut = (name: string) => ({ share: () => Promise.reject(Object.assign(new Error('x'), { name })) });
    expect(await hand(shut('AbortError')).ask({ of: 'share', text: 'a' })).toEqual(NO('AbortError'));
    expect(await hand(shut('SomethingElse')).ask({ of: 'share', text: 'a' })).toEqual(NO('NotAllowedError'));
    expect(await hand({ share: undefined }).ask({ of: 'share', text: 'a' })).toEqual(NO('TypeError'));
    expect(await hand({ canShare: () => false }).ask({ of: 'share', files: [pic(PNG)] })).toEqual(NO('TypeError'));
    expect(await hand({ clipboard: undefined }).ask({ of: 'copy', text: 'a' })).toEqual(NO('NotAllowedError'));
    const h = hand(); h.d.heard({ doc: 'a', n: 1, of: 'share', text: 'a' }); h.d.play('pg_b'); await soon(); expect(h.got).toEqual([]);
  });
});

/** The bridge's own part, run on a window of its own. */
function page(navigator: Record<string, unknown> = { wakeLock: {}, maxTouchPoints: 5 }) {
  const src = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
  const part = src.slice(src.indexOf('  // Devices: what a frame'), src.indexOf('  // Sensors: a frame')) + '\n;this.supports = supports;';
  const window = new EventTarget(), document = Object.assign(new EventTarget(), { hidden: false, baseURI: 'https://app.tiffin.club/play/pg_a' }), parent = {}, said: Record<string, unknown>[] = [];
  class Navigator {}
  if (navigator.vibrate) { Object.assign(Navigator.prototype, { vibrate: navigator.vibrate }); delete navigator.vibrate; }
  Object.setPrototypeOf(navigator, Navigator.prototype);
  const ctx: Record<string, any> = { Navigator, window, document, parent, navigator, EventTarget, Event, Blob, URL, DOMException, location: { origin: 'https://app.tiffin.club' }, DeviceOrientationEvent: class {}, ADD: EventTarget.prototype.addEventListener, say: (m: object) => said.push(m as Record<string, unknown>), focused: false };
  runInNewContext(part, ctx);
  const app = (data: object, source: unknown = parent) => { window.dispatchEvent(Object.assign(new Event('message'), { data, source })); };
  return { said, app, supports: ctx.supports as (n: string) => boolean, wake: navigator.wakeLock as any, nav: navigator as any, focus: (on = true) => { ctx.focused = on; app({ tiffin: 'inside', on }); }, away: () => { document.hidden = true; document.dispatchEvent(new Event('visibilitychange')); document.hidden = false; document.dispatchEvent(new Event('visibilitychange')); } };
}

describe('the page\'s side of the devices', () => {
  it('says at once what this phone has, and nothing of what it does not know', () => {
    expect(['wakeLock', 'sensors', 'bluetooth', 'constructor'].map(page().supports)).toEqual([true, true, false, false]);
    const old = page({ maxTouchPoints: 0 }); expect(['wakeLock', 'sensors'].map(old.supports)).toEqual([false, false]); expect(old.wake).toBeUndefined();
  });
  it('gives the page its sentinel wherever it plays, and asks the app in Focus alone, each time it begins', async () => {
    const p = page(), s = await p.wake.request('screen'); expect([s.type, s.released, p.said]).toEqual(['screen', false, [{ tiffin: 'device', doc: p.said[0]!.doc }]]);
    p.focus(); expect(p.said.at(-1)).toMatchObject({ tiffin: 'device', of: 'awake', on: true, doc: expect.stringMatching(/^\w+$/) });
    p.focus(false); p.focus(); expect(p.said.at(-1)).toMatchObject({ on: true });
    await expect(p.wake.request('system')).rejects.toMatchObject({ name: 'TypeError' });
  });
  it('lets go when the last sentinel is released, and says release when the phone did it, to the app\'s word alone', async () => {
    const p = page(); p.focus(); const a = await p.wake.request(), b = await p.wake.request('screen'), heard: string[] = [];
    a.addEventListener('release', () => heard.push('a')); b.onrelease = () => heard.push('b');
    await a.release(); await a.release(); expect([a.released, p.said.at(-1)!.on]).toEqual([true, true]);
    await b.release(); expect(p.said.at(-1)).toMatchObject({ on: false }); expect(heard).toEqual(['a', 'b']);
    const c = await p.wake.request(); p.app({ tiffin: 'device', of: 'awake', off: true }, {}); expect(c.released).toBe(false);
    p.app({ tiffin: 'device', of: 'awake', off: true }); expect(c.released).toBe(true);
  });
  it('a page that asks again on its return, as it must in a browser, is left holding one', async () => {
    const p = page(); p.focus(); const a = await p.wake.request(); p.away(); expect(a.released).toBe(false);
    const b = await p.wake.request(); expect([a.released, b.released]).toEqual([true, false]);
    await b.release(); expect(p.said.at(-1)).toMatchObject({ on: false });
  });
});

describe('the page\'s side of sharing and copying', () => {
  const own: string[] = [], give = () => page({ maxTouchPoints: 5, share: async () => { own.push('share'); }, canShare: () => false, clipboard: { writeText: async () => { own.push('copy'); } } });
  const file = (type = 'image/png', size = 4) => Object.assign(new Blob([new Uint8Array(size)], { type }), { name: 'card.png' });
  it('uses the browser\'s own names, by the app in Focus and by the browser itself out of it', async () => {
    const p = give(); await p.nav.share({ text: 'a' }); await p.nav.clipboard.writeText('a'); expect([own, p.said.length]).toEqual([['share', 'copy'], 1]);
    p.focus(); const s = p.nav.share({ title: 'T', url: '?p=1' }); expect(p.said.at(-1)).toMatchObject({ of: 'share', title: 'T', url: 'https://app.tiffin.club/play/pg_a?p=1' });
    p.app({ tiffin: 'device', n: p.said.at(-1)!.n, ok: true }, {}); p.app({ tiffin: 'device', n: p.said.at(-1)!.n, ok: true }); expect(await s).toBeUndefined();
    const c = p.nav.clipboard.writeText(42); expect(p.said.at(-1)).toMatchObject({ of: 'copy', text: '42' });
    p.app({ tiffin: 'device', n: p.said.at(-1)!.n, ok: false, error: 'NotAllowedError' }); await expect(c).rejects.toMatchObject({ name: 'NotAllowedError' });
  });
  it('sends pictures as their bytes, and says beforehand what cannot go, within the app\'s own limits', async () => {
    const p = give(); p.focus();
    expect([{ files: [file()] }, { text: '' }, { files: Array(PICTURES_MAX).fill(file()) }, { files: [file('image/webp', PICTURES_BYTES)] }].map(p.nav.canShare)).toEqual([true, true, true, true]);
    expect([undefined, {}, { files: [] }, { files: Array(PICTURES_MAX + 1).fill(file()) }, { files: [file('image/webp', PICTURES_BYTES + 1)] }, { files: [file('image/svg+xml')] }, { url: 'http://example.com' }].map(p.nav.canShare)).toEqual(Array(7).fill(false));
    await expect(p.nav.share({ files: [file('text/html')] })).rejects.toMatchObject({ name: 'TypeError' });
    void p.nav.share({ files: [file()], text: 'x' }); await soon(); const f = (p.said.at(-1) as any).files; expect([f[0].name, f[0].bytes.byteLength]).toEqual(['card.png', 4]);
  });
  it('leaves a browser that cannot share without it, and says so', () => {
    const p = page({ clipboard: {} }); expect([p.nav.share, p.nav.canShare, p.supports('share'), p.supports('clipboard')]).toEqual([undefined, undefined, false, false]);
    expect(['share', 'clipboard'].map(give().supports)).toEqual([true, true]);
  });
});

describe('the buzz in the hand', () => {
  const felt: number[][] = [], hold = () => { felt.length = 0; const p = phone(undefined, { vibrate: (x: number[]) => { felt.push(x); return true; } }); p.d.play('pg_a'); return { ...p, buzz: (pattern: unknown) => p.d.heard({ doc: 'a', of: 'buzz', pattern }) }; };
  const spent = (p: number[]) => p.reduce((n, x, i) => (i % 2 ? n : n + x), 0);
  it('plays a page\'s pattern in Focus, each pulse and the whole kept short', () => {
    const p = hold(); p.buzz([30, 50, 30]); p.clock.now = 9000; p.buzz([5000, 5000, 80]); expect(felt).toEqual([[30, 50, 30], [200, 1000, 80]]);
    p.clock.now = 20000; p.buzz(Array(400).fill(200)); expect(spent(felt[2]!)).toBe(1000); expect(felt[2]!.length).toBeLessThanOrEqual(20);
    for (const x of ['a', [NaN], [-1], ['5'], null]) p.buzz(x); expect(felt).toHaveLength(3);
  });
  it('is at rest half the time, however often a page asks', () => {
    const p = hold(); for (let i = 0; i < 200; i++) { p.buzz([200]); p.clock.now += 100; }
    expect(felt.reduce((n, x) => n + spent(x), 0)).toBeLessThanOrEqual(1000 + 20000 / 2);
  });
  it('stops as the page is covered or left, plays none there, and leaves the app\'s own feel alone', () => {
    const p = hold(); p.d.hold(true); p.buzz([50]); expect(felt).toEqual([]); p.d.hold(false);
    p.buzz([200, 100, 200]); p.d.hold(true); p.d.hold(true); expect(felt).toEqual([[200, 100, 200], [0]]); p.d.hold(false);
    p.buzz([200]); p.d.play(null); p.buzz([200]); expect(felt.slice(2)).toEqual([[200], [0]]);
    const q = hold(); q.buzz([20]); q.clock.now = 500; q.d.hold(true); expect(felt).toEqual([[20]]);
    const calm = hold(); calm.clock.calm = true; calm.buzz([50]); expect(felt).toEqual([]);
  });
  it('is the browser\'s own name in the page, in Focus alone, and is not there where the phone has none', () => {
    const p = page({ maxTouchPoints: 5, vibrate: () => { throw new Error('the frame\'s own'); } }); expect([p.supports('vibrate'), p.nav.vibrate(20)]).toEqual([true, false]);
    p.focus(); expect([p.nav.vibrate(20), p.nav.vibrate([10, 5, 10]), p.nav.vibrate(-1), p.nav.vibrate('x')]).toEqual([true, true, false, false]);
    expect(p.said.slice(-2)).toMatchObject([{ of: 'buzz', pattern: [20] }, { of: 'buzz', pattern: [10, 5, 10] }]);
    const iphone = page(); expect([iphone.supports('vibrate'), iphone.nav.vibrate]).toEqual([false, undefined]);
  });
});

it('no page is given a device by its frame, and an agent is told how to ask', () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  for (const f of ['../web/src/Pages.tsx', '../web/src/InPlace.tsx']) expect(read(f)).not.toMatch(/allow="[^"]*(?:screen-wake-lock|camera|microphone|geolocation|web-share|clipboard)/);
  expect(FRAME.in_the_page.phone).toMatch(/tiffin\.supports\(name\).*wakeLock.*no iPhone vibrates/);
});
