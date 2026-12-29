import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { FRAME } from '../src/connector/frame.js';
import { answers } from '../web/src/consent.js';
import { BANDS, heardOf, type Heard } from '../web/src/heard.js';
import { phoneRelay, type Phone, type Shown } from '../web/src/phone.js';
import { PICTURES_BYTES, PICTURES_MAX, WORDS_MAX, type Shared } from '../web/src/share.js';

/*
 * What of the phone a page has held on for it (web/src/phone.ts; the bridge's Devices): the one page played in Focus, while
 * nothing covers it and the app is in sight, and nothing of it is left on after. In a browser: tests/phone.e2e.mjs.
 */
const LINK = 'https://app.tiffin.club/?p=pg_a';
const soon = () => new Promise((r) => setTimeout(r));
const disk = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
/** A phone whose screen locks are counted. `lock`: what the browser says to each ask. */
function phone(lock: (() => Promise<void>) | null = async () => undefined, more: Record<string, unknown> = {}, kept: { who?: { id: string; v: string | null; as?: { title: string; color: string } }; store?: ReturnType<typeof disk>; said?: Map<string, boolean> } = {}) {
  const seen = Object.assign(new EventTarget(), { hidden: false }), locks: (EventTarget & { on: boolean })[] = [], got: Record<string, unknown>[] = [], clock = { now: 0, calm: false };
  const { who, store, said } = { who: { id: 'pg_a', v: '1' as string | null }, store: disk(), said: new Map<string, boolean>(), ...kept }, shown: Shown[] = [];
  const request = async () => {
    await lock!();
    const l = Object.assign(new EventTarget(), { on: true, release: async () => { if (l.on) { l.on = false; l.dispatchEvent(new Event('release')); } } });
    locks.push(l); return l;
  };
  const d = phoneRelay({ document: seen, navigator: { ...(lock ? { wakeLock: { request } } : {}), ...more }, senses: more.senses, performance: { now: () => clock.now }, matchMedia: () => ({ matches: clock.calm }), says: more.says } as unknown as Phone, (m) => got.push(m as Record<string, unknown>), () => ({ link: LINK, who }), (s) => shown.push(s), answers(() => store, said));
  return {
    d, got, locks, clock, who, shown: () => shown.at(-1), on: () => locks.filter((l) => l.on).length,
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
function page(navigator: Record<string, unknown> = { wakeLock: {}, maxTouchPoints: 5 }, canvas: () => object = () => ({})) {
  const src = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
  const part = src.slice(src.indexOf('  // Devices: what a frame'), src.indexOf('  // Sensors: a frame')) + '\n;this.supports = supports; this.hear = function(f) { return hears(f); };';
  const window = new EventTarget(), document = Object.assign(new EventTarget(), { hidden: false, baseURI: 'https://app.tiffin.club/play/pg_a', createElement: canvas }), parent = {}, said: Record<string, unknown>[] = [];
  class Navigator {}
  if (navigator.vibrate) { Object.assign(Navigator.prototype, { vibrate: navigator.vibrate }); delete navigator.vibrate; }
  Object.setPrototypeOf(navigator, Navigator.prototype);
  class HTMLCanvasElement { captureStream() {} }
  const ctx: Record<string, any> = { HTMLCanvasElement, Navigator, window, document, parent, navigator, EventTarget, Event, Blob, URL, DOMException, setTimeout, clearTimeout, location: { origin: 'https://app.tiffin.club' }, DeviceOrientationEvent: class {}, ADD: EventTarget.prototype.addEventListener, say: (m: object) => said.push(m as Record<string, unknown>), focused: false };
  runInNewContext(part, ctx);
  const app = (data: object, source: unknown = parent) => { window.dispatchEvent(Object.assign(new Event('message'), { data, source })); };
  return { said, app, hear: ctx.hear as (f: (h: unknown) => void) => () => void, supports: ctx.supports as (n: string) => boolean, wake: navigator.wakeLock as any, nav: navigator as any, focus: (on = true) => { ctx.focused = on; app({ tiffin: 'inside', on }); }, away: () => { document.hidden = true; document.dispatchEvent(new Event('visibilitychange')); document.hidden = false; document.dispatchEvent(new Event('visibilitychange')); } };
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

/** A phone that knows where it is. `move` is its next fix, `fail` its error. */
function walk(kept: Parameters<typeof phone>[2] = {}, nav: object = {}, says?: () => string) {
  type W = { yes: (p: object) => void; no: (e: { code: number }) => void; how: { enableHighAccuracy: boolean } };
  const on = new Map<number, W>(), all: W[] = []; let ids = 0;
  const p = phone(undefined, { geolocation: { watchPosition: (yes: W['yes'], no: W['no'], how: W['how']) => { const w = { yes, no, how }; on.set(++ids, w); all.push(w); return ids; }, clearWatch: (id: number) => { on.delete(id); } }, ...nav, says }, kept);
  const fix = (latitude: number, longitude: number) => ({ timestamp: 7, coords: { latitude, longitude, accuracy: 6, altitude: 30, altitudeAccuracy: 2, heading: 90, speed: 1 } });
  return { ...p, on, all, move: (a: number, b: number, w = [...on.values()].at(-1)!) => w.yes(fix(a, b)), fail: (code: number) => [...on.values()].at(-1)!.no({ code }), ask: (of = 'near', yes = true, doc = 'a') => p.d.heard({ doc, of, on: yes }) };
}
const ROUGH = { latitude: 37.77, longitude: -122.42, accuracy: 1000, altitude: null, altitudeAccuracy: null, heading: null, speed: null };

describe('where the person is', () => {
  it('is asked of the person first, in Focus alone, and of the phone in their tap', () => {
    const p = walk(); p.ask(); expect([p.shown(), p.on.size]).toEqual([undefined, 0]);
    p.d.play('pg_a'); p.ask(); expect([p.shown(), p.on.size]).toEqual([{ ask: 'near', on: [] }, 0]);
    p.d.answer('exact', true); expect(p.on.size).toBe(0);
    p.d.answer('near', true); expect([p.shown(), p.on.size]).toEqual([{ ask: null, on: ['near'] }, 1]); expect(p.got).toEqual([{ tiffin: 'device', of: 'near', on: true }]);
  });
  it('is told to about a kilometre, only as that changes, and the very spot only on a yes of its own', () => {
    const p = walk(); p.d.play('pg_a'); p.ask(); p.d.answer('near', true); p.move(37.77493, -122.41942); p.move(37.77481, -122.41931);
    expect(p.got.slice(1)).toEqual([{ tiffin: 'device', of: 'near', fix: { timestamp: 7, coords: ROUGH } }]); expect(p.all[0]!.how.enableHighAccuracy).toBe(false);
    p.ask('exact'); expect([p.shown(), p.on.size]).toEqual([{ ask: 'exact', on: ['near'] }, 1]);
    p.d.answer('exact', true); p.move(37.77493, -122.41942); expect(p.got.at(-1)).toMatchObject({ of: 'exact', fix: { coords: { latitude: 37.77493, accuracy: 6, heading: 90 } } });
  });
  it('stops under a menu, out of sight, and as the page is left or loaded again, and a fix on its way then goes nowhere', async () => {
    const p = walk(); p.d.play('pg_a'); p.ask(); p.d.answer('near', true); await soon(); const late = [...p.on.values()][0]!, n = () => p.got.filter((m) => m.fix).length;
    p.d.hold(true); expect([p.on.size, p.shown()]).toEqual([0, { ask: null, on: [] }]); p.move(1, 1, late); expect(n()).toBe(0);
    p.d.hold(false); await soon(); expect(p.on.size).toBe(1); p.sight(false); expect(p.on.size).toBe(0); p.sight(true); await soon(); expect(p.on.size).toBe(1);
    p.d.heard({ doc: 'b' }); expect(p.on.size).toBe(0); p.ask('near', true, 'b'); await soon(); expect(p.on.size).toBe(1); p.d.play('pg_b'); expect(p.on.size).toBe(0); p.move(1, 1, late); expect(n()).toBe(0);
  });
  it('is not asked under a menu, and an ask there is taken away and comes back', () => {
    const p = walk(); p.d.play('pg_a'); p.d.hold(true); p.ask(); expect(p.shown()).toBeUndefined(); p.d.hold(false); expect(p.shown()!.ask).toBe('near');
    p.d.hold(true); expect(p.shown()!.ask).toBeNull(); p.d.answer('near', true); expect(p.on.size).toBe(0); p.d.hold(false); p.d.play(null); expect(p.shown()!.ask).toBeNull();
  });
  it('keeps a no till the app is closed, and tells the page', () => {
    const store = disk(), said = new Map<string, boolean>(), p = walk({ store, said }); p.d.play('pg_a'); p.ask(); p.d.answer('near', false); expect(p.got).toEqual([{ tiffin: 'device', of: 'near', off: true }]);
    p.ask(); p.ask('exact'); expect([p.shown()!.ask, p.on.size, p.got.length]).toEqual([null, 0, 3]);
    const after = walk({ store }); after.d.play('pg_a'); after.ask(); expect(after.shown()!.ask).toBe('near');
  });
  it('keeps a yes for this page as it was: another page, a new version, or no version to know it by asks again', () => {
    const store = disk(), had = (who: { id: string; v: string | null }) => { const p = walk({ store, who }); p.d.play(who.id); p.ask(); return p; };
    had({ id: 'pg_a', v: '1' }).d.answer('near', true); expect(had({ id: 'pg_a', v: '1' }).on.size).toBe(1);
    for (const who of [{ id: 'pg_b', v: '1' }, { id: 'pg_a', v: '2' }, { id: 'pg_a', v: null }]) expect([had(who).shown()!.ask, had(who).on.size]).toEqual(['near', 0]);
    had({ id: 'pg_c', v: null }).d.answer('near', true); expect(had({ id: 'pg_c', v: null }).on.size).toBe(0);
  });
  it('is taken back by a tap, on this device too', async () => {
    const store = disk(), p = walk({ store }); p.d.play('pg_a'); p.ask(); p.d.answer('near', true); await soon(); p.d.stop('near'); expect([p.on.size, p.got.at(-1)]).toEqual([0, { tiffin: 'device', of: 'near', off: true }]);
    p.ask(); expect([p.shown(), p.on.size]).toEqual([{ ask: null, on: [], no: ['near'] }, 0]);
    // Struck through over the work, its mark lets it be asked again.
    p.d.again('near'); expect(p.shown()!.ask).toBe('near'); p.d.answer('near', true); expect(p.shown()).toEqual({ ask: null, on: [] }); p.ask(); expect(p.on.size).toBe(1);
    p.d.stop('near');
    const after = walk({ store }); after.d.play('pg_a'); after.ask(); expect(after.shown()!.ask).toBe('near');
  });
  it('goes on through a fix that did not come, and ends where the phone says no or has none', async () => {
    const p = walk(); p.d.play('pg_a'); p.ask(); p.d.answer('near', true); await soon(); p.fail(2); expect([p.on.size, p.got.at(-1)]).toEqual([1, { tiffin: 'device', of: 'near', error: 2 }]);
    p.fail(1); expect([p.on.size, p.shown(), p.got.at(-1)]).toEqual([0, { ask: null, on: [], no: ['near'] }, { tiffin: 'device', of: 'near', off: true }]);
    const none = phone(); none.d.play('pg_a'); none.d.heard({ doc: 'a', of: 'near', on: true }); none.d.answer('near', true); await soon(); expect(none.got.at(-1)).toEqual({ tiffin: 'device', of: 'near', off: true });
  });
  it('closed on neither answer is a no to that ask alone: the next press is asked, and what asks by itself is not', () => {
    const tap = { isActive: true }, p = walk({}, { userActivation: tap }); p.d.play('pg_a'); p.ask(); p.d.pass('near'); expect([p.got.at(-1), p.shown()]).toEqual([{ tiffin: 'device', of: 'near', off: true }, { ask: null, on: [], no: ['near'] }]);
    p.ask(); expect(p.shown()!.ask).toBeNull(); p.clock.now = 2000; tap.isActive = false; p.ask(); expect(p.shown()!.ask).toBeNull(); tap.isActive = true; p.ask(); expect(p.shown()!.ask).toBe('near');
  });
  it('is told of where the phone keeps it from tiffin, at a press alone, whatever was let before', () => {
    const tap = { isActive: false }, store = disk(), before = walk({ store }); before.d.play('pg_a'); before.ask(); before.d.answer('near', true);
    const p = walk({ store }, { userActivation: tap }, () => 'denied'); p.d.play('pg_a'); p.ask(); expect([p.shown()!.ask, p.on.size]).toEqual([null, 0]);
    tap.isActive = true; p.ask(); expect([p.shown()!.ask, p.on.size]).toEqual(['near', 0]);
  });
  it('stands in the list of what was let, by the work\'s name, and taken out of it there it is off at once', async () => {
    const store = disk(), said = new Map<string, boolean>(), as = { title: 'Rain', color: '#123' }, p = walk({ store, said, who: { id: 'pg_a', v: '1', as } }); p.d.play('pg_a'); p.ask(); p.d.answer('near', true);
    const may = answers(() => store, said, new Map()); expect(may.given()).toEqual([{ who: { id: 'pg_a', v: '1', as }, of: 'near' }]);
    await soon(); may.say(may.given()[0]!.who, 'near', false); p.d.recheck(); expect([p.on.size, may.given(), p.got.at(-1)]).toEqual([0, [], { tiffin: 'device', of: 'near', off: true }]);
  });
  it('lives through a device that keeps nothing, or keeps something else', () => {
    for (const getItem of [() => { throw new Error('no'); }, () => '{"pg_a":5}', () => 'null', () => '[', () => '{"pg_a":{"v":"1","yes":"near"}}']) {
      const p = walk({ store: { getItem, setItem: () => { throw new Error('full'); } } as never }); p.d.play('pg_a'); p.ask(); expect(p.shown()!.ask).toBe('near'); p.d.answer('near', true); expect(p.on.size).toBe(1);
    }
  });
});

describe('the page\'s side of where the person is', () => {
  const at = { timestamp: 7, coords: ROUGH }, give = () => { const p = page({ geolocation: {} }), got: any[] = [], told = (k: string) => (x: any) => got.push([k, x.code ?? x]); return { ...p, geo: p.nav.geolocation, got, told, last: () => p.said.at(-1), tell: (m: object) => p.app({ tiffin: 'device', of: 'near', ...m }) }; };
  it('is the browser\'s own: once, or as they move, asked of the app while anyone waits', () => {
    const p = give(); expect(p.supports('geolocation')).toBe(true); p.geo.getCurrentPosition(p.told('once')); expect(p.said).toHaveLength(1);
    p.focus(); expect(p.last()).toMatchObject({ of: 'near', on: true }); p.tell({ on: true }); p.tell({ fix: at }); expect(p.got).toEqual([['once', at]]); expect(p.last()).toMatchObject({ of: 'near', on: false });
    const id = p.geo.watchPosition(p.told('watch')); p.tell({ fix: at }); p.tell({ fix: at }); expect(p.got).toHaveLength(3); p.geo.clearWatch(id); expect(p.last()).toMatchObject({ on: false }); p.tell({ fix: at }); expect(p.got).toHaveLength(3);
    p.geo.watchPosition(p.told('exact'), undefined, { enableHighAccuracy: true }); expect(p.last()).toMatchObject({ of: 'exact', on: true }); expect(() => p.geo.getCurrentPosition()).toThrow();
  });
  it('answers one who asks while they are still there, by what was told last', async () => {
    const p = give(); p.focus(); p.geo.watchPosition(p.told('watch')); p.tell({ on: true }); p.tell({ fix: at }); const n = p.said.length; p.geo.getCurrentPosition(p.told('once')); await soon(); expect([p.got.at(-1), p.said.length]).toEqual([['once', at], n]);
  });
  it('hears a no as the browser says it, and a time limit runs from the yes', async () => {
    const p = give(); p.focus(); p.geo.getCurrentPosition(p.told('yes'), p.told('no'), { timeout: 5 }); await new Promise((r) => setTimeout(r, 20)); expect(p.got).toEqual([]);
    p.tell({ on: true }); await new Promise((r) => setTimeout(r, 20)); expect(p.got).toEqual([['no', 3]]);
    p.geo.watchPosition(p.told('yes'), p.told('no')); p.tell({ error: 2 }); p.tell({ off: true }); p.tell({ fix: at }); expect(p.got.slice(1)).toEqual([['no', 2], ['no', 1]]);
    expect(page().supports('geolocation')).toBe(false);
  });
});

/** A phone with a camera and a microphone. `shoot` is the camera's next picture, `sound` what the microphone hears. */
function studio(refuse = false, broken: object = {}) {
  const asked: any[] = [], tracks: (EventTarget & { live: boolean })[] = [], calls: string[] = []; let next: ((p: object | null) => void) | undefined, give: ((h: Heard) => void) | undefined, eyes = 0, ears = 0;
  const senses = {
    eyeOf: () => { eyes++; return { next: () => new Promise((r) => { next = r; }), close: () => { eyes--; next?.(null); } }; },
    ear: () => { calls.push('ear'); ears++; return { open: (_: unknown, g: typeof give) => { give = g; }, close: () => { ears--; give = undefined; } }; }, ...broken,
  };
  const getUserMedia = async (what: any) => { calls.push('ask'); asked.push(what); if (refuse) throw new Error('no'); const t = Object.assign(new EventTarget(), { live: true, stop: () => { t.live = false; } }); tracks.push(t); return { getTracks: () => [t] }; };
  const p = phone(undefined, { mediaDevices: { getUserMedia }, senses }); p.d.play('pg_a');
  return { ...p, asked, tracks, calls, live: () => [tracks.filter((t) => t.live).length, eyes, ears], ask: (of: string, m: object = {}) => p.d.heard({ doc: 'a', of, on: true, ...m }), frames: () => p.got.filter((m) => m.frame).length,
    shoot: async () => { const f = { shut: false, close: () => { f.shut = true; } }; next?.(f); await soon(); return f; }, sound: (h: Heard) => give?.(h) };
}

describe('the camera and the microphone', () => {
  it('are asked of the person first, each on its own, and of the phone in that same tap', async () => {
    const p = studio(); p.ask('camera', { facing: 'environment' }); p.ask('mic'); expect([p.shown(), p.asked]).toEqual([{ ask: 'camera', on: [] }, []]);
    p.d.answer('camera', true); expect(p.asked).toHaveLength(1); expect(p.asked[0]).toMatchObject({ audio: false, video: { facingMode: 'environment' } }); expect(p.shown()).toEqual({ ask: 'mic', on: ['camera'] });
    p.d.answer('mic', true); expect(p.calls).toEqual(['ask', 'ear', 'ask']); expect(p.asked[1]).toMatchObject({ video: false }); await soon(); expect([p.live(), p.shown()!.on]).toEqual([[2, 1, 1], ['camera', 'mic']]);
  });
  it('gives pictures one at a time, the next once the page took the last', async () => {
    const p = studio(); p.ask('camera'); p.d.answer('camera', true); await soon(); const got = () => p.d.heard({ doc: 'a', of: 'camera', got: true });
    await p.shoot(); await p.shoot(); expect(p.frames()).toBe(1); got(); await soon(); await p.shoot(); expect(p.frames()).toBe(2);
  });
  it('gives of the microphone how loud and how high it is, and no sound', async () => {
    const p = studio(); p.ask('mic'); p.d.answer('mic', true); await soon(); p.sound({ level: .5, bands: [1, 0] }); expect(p.got.at(-1)).toEqual({ tiffin: 'device', of: 'mic', heard: { level: .5, bands: [1, 0] } });
    const h = heardOf(new Uint8Array(1024).fill(255), 24000, new Float32Array(2048).fill(.1)); expect([h.level, h.bands]).toEqual([.4, Array(BANDS).fill(1)]);
    const low = new Uint8Array(1024); low[4] = 255; const b = heardOf(low, 24000, new Float32Array(0)); expect([b.level, b.bands.indexOf(1) >= 0, b.bands.lastIndexOf(1) < BANDS / 2]).toEqual([0, true, true]);
    expect(heardOf(new Uint8Array(1024), 24000, new Float32Array(2048)).bands.every((x) => x === 0)).toBe(true);
  });
  it('are let go under a menu, out of sight, on the next page and as the page loads again, however late the phone gives them', async () => {
    const p = studio(); p.ask('camera'); p.ask('mic'); p.d.answer('camera', true); p.d.answer('mic', true); await soon();
    p.d.hold(true); expect([p.live(), p.shown()!.on]).toEqual([[0, 0, 0], []]); p.d.hold(false); await soon(); expect(p.live()).toEqual([2, 1, 1]);
    p.sight(false); expect(p.live()).toEqual([0, 0, 0]); p.sight(true); p.d.hold(true); await soon(); expect(p.live()).toEqual([0, 0, 0]); p.d.hold(false); await soon();
    p.d.heard({ doc: 'b' }); expect(p.live()).toEqual([0, 0, 0]); p.d.heard({ doc: 'b', of: 'camera', on: true }); p.d.play('pg_b'); await soon(); expect(p.live()).toEqual([0, 0, 0]);
  });
  it('shuts a picture that comes after the camera was let go', async () => {
    const p = studio(); p.ask('camera'); p.d.answer('camera', true); await soon(); const late = p.shoot(); p.d.hold(true); await late; expect(p.live()).toEqual([0, 0, 0]);
  });
  it('are let go where the app itself cannot see or hear them', async () => {
    const no = () => { throw new Error('no'); };
    for (const [of, broken] of [['camera', { eyeOf: no }], ['camera', { eyeOf: () => ({ next: () => Promise.reject(new Error('no')), close: () => undefined }) }], ['mic', { ear: () => ({ open: no, close: () => undefined }) }]] as const) {
      const p = studio(false, broken); p.ask(of); p.d.answer(of, true); await soon(); await soon();
      expect([p.tracks.length, p.live()[0], p.got.at(-1), p.shown()!.on]).toEqual([1, 0, { tiffin: 'device', of, off: true }, []]);
    }
  });
  it('turns the camera round as the page asks, without asking the person again', async () => {
    const p = studio(); p.ask('camera', { facing: 'user' }); p.d.answer('camera', true); await soon(); p.ask('camera', { facing: 'user' }); expect(p.asked).toHaveLength(1);
    p.ask('camera', { facing: 'environment' }); await soon(); expect([p.live()[0], p.asked[1].video.facingMode, p.shown()!.ask]).toEqual([1, 'environment', null]);
  });
  it('tells the page where the person, the phone or the other end says no, and keeps no yes past the app', async () => {
    const OFF = { tiffin: 'device', of: 'camera', off: true }, a = studio(); a.ask('camera'); a.d.answer('camera', false); expect([a.got.at(-1), a.asked]).toEqual([OFF, []]);
    const b = studio(true); b.ask('camera'); b.d.answer('camera', true); await soon(); expect([b.got.at(-1), b.shown()!.on]).toEqual([OFF, []]); b.ask('mic'); b.d.answer('mic', true); await soon(); expect(b.live()).toEqual([0, 0, 0]);
    const c = studio(); c.ask('camera'); c.d.answer('camera', true); await soon(); c.tracks[0]!.dispatchEvent(new Event('ended')); expect([c.got.at(-1), c.live()]).toEqual([OFF, [0, 0, 0]]);
    const store = disk(), had = (said: Map<string, boolean>) => { const p = phone(undefined, {}, { store, said }); p.d.play('pg_a'); p.d.heard({ doc: 'a', of: 'camera', on: true }); return p; };
    const said = new Map<string, boolean>(); had(said).d.answer('camera', true); expect([had(said).shown()?.ask ?? null, had(new Map()).shown()!.ask]).toEqual([null, 'camera']);
  });
});

describe('the page\'s side of the camera and the microphone', () => {
  /** A canvas that gives a stream of one track, as a browser's does. */
  const give = () => {
    const drawn: object[] = [], tracks: any[] = [], canvas = () => ({ width: 0, height: 0, getContext: () => ({ drawImage: (f: object) => drawn.push(f) }), captureStream: () => { const t = Object.assign(new EventTarget(), { readyState: 'live', stop() { this.readyState = 'ended'; } }); tracks.push(t); return { getVideoTracks: () => [t] }; } });
    const p = page({ mediaDevices: { getUserMedia: async () => 'its own' } }, canvas), frame = () => { const f = { width: 640, height: 480, shut: false, close: () => { f.shut = true; } }; p.app({ tiffin: 'device', of: 'camera', frame: f }); return f; };
    return { ...p, cam: (o: object) => p.nav.mediaDevices.getUserMedia(o) as Promise<any>, drawn, tracks, frame, last: () => p.said.at(-1), of: (of: string, m: object) => p.app({ tiffin: 'device', of, ...m }) };
  };
  it('gives a stream once there is a picture, says each was taken, and lets the camera go as its track is stopped', async () => {
    const p = give(); expect(['camera', 'microphone'].map(p.supports)).toEqual([true, true]); const s = p.cam({ video: { facingMode: { ideal: 'environment' } } }); expect(p.said).toHaveLength(1);
    p.focus(); expect(p.last()).toMatchObject({ of: 'camera', on: true, facing: 'environment' }); const f = p.frame(); expect([f.shut, p.last()]).toMatchObject([true, { of: 'camera', got: true }]);
    const t = (await s).getVideoTracks()[0]; p.frame(); expect([p.drawn.length, p.tracks.length]).toEqual([2, 1]); t.stop(); expect([t.readyState, p.last()]).toMatchObject(['ended', { of: 'camera', on: false }]);
  });
  it('refuses the sound, and hears a no as the browser says it, before a picture and after', async () => {
    const p = give(); p.focus(); await expect(p.cam({ audio: true, video: true })).rejects.toMatchObject({ name: 'NotSupportedError' }); expect(await p.cam({})).toBe('its own');
    const no = p.cam({ video: true }); expect(p.last()).toMatchObject({ facing: 'user' }); p.of('camera', { off: true }); await expect(no).rejects.toMatchObject({ name: 'NotAllowedError' });
    const s = p.cam({ video: true }); p.frame(); const t = (await s).getVideoTracks()[0]; let ended = 0; t.addEventListener('ended', () => ended++); p.of('camera', { off: true }); expect([ended, t.readyState]).toEqual([1, 'ended']);
  });
  it('tells how loud it is to each who listens, till the last has gone or the answer is no', () => {
    const p = give(), a: any[] = [], b: any[] = []; const stop = p.hear((h: any) => a.push(h)); p.focus(); expect(p.last()).toMatchObject({ of: 'mic', on: true }); p.hear((h: any) => b.push(h)); p.of('mic', { heard: { level: 1 } }); stop(); p.of('mic', { heard: { level: 2 } });
    expect([a, b]).toEqual([[{ level: 1 }], [{ level: 1 }, { level: 2 }]]); p.of('mic', { off: true }); expect(b.at(-1)).toBeNull(); const again = p.hear(() => undefined); expect(p.last()).toMatchObject({ on: true }); again(); again(); expect(p.last()).toMatchObject({ of: 'mic', on: false });
    expect(['camera', 'microphone'].map(page().supports)).toEqual([false, false]);
  });
});

it('no page is given a device by its frame, and an agent is told how to ask', () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  for (const f of ['../web/src/Pages.tsx', '../web/src/InPlace.tsx']) expect(read(f)).not.toMatch(/allow="[^"]*(?:screen-wake-lock|camera|microphone|geolocation|web-share|clipboard)/);
  expect(FRAME.in_the_page.phone).toMatch(/tiffin\.supports\(name\).*wakeLock.*no iPhone vibrates.*geolocation.*about a kilometre.*tiffin\.hear\(fn\).*the sound itself is never given/);
});
