import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { FRAME } from '../src/connector/frame.js';
import { devices, type Phone } from '../web/src/devices.js';

/*
 * What of the phone a page has held on for it (web/src/devices.ts; the bridge's Devices): the one page played in Focus, while
 * nothing covers it and the app is in sight, and nothing of it is left on after. In a browser: tests/devices.e2e.mjs.
 */
const soon = () => new Promise((r) => setTimeout(r));
/** A phone whose screen locks are counted. `lock`: what the browser says to each ask. */
function phone(lock: (() => Promise<void>) | null = async () => undefined) {
  const seen = Object.assign(new EventTarget(), { hidden: false }), locks: (EventTarget & { on: boolean })[] = [], got: Record<string, unknown>[] = [];
  const request = async () => {
    await lock!();
    const l = Object.assign(new EventTarget(), { on: true, release: async () => { if (l.on) { l.on = false; l.dispatchEvent(new Event('release')); } } });
    locks.push(l); return l;
  };
  const d = devices({ document: seen, navigator: lock ? { wakeLock: { request } } : {} } as unknown as Phone, (m) => got.push(m as Record<string, unknown>));
  return {
    d, got, locks, on: () => locks.filter((l) => l.on).length,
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

/** The bridge's own part, run on a window of its own. */
function page(navigator: Record<string, unknown> = { wakeLock: {}, maxTouchPoints: 5 }) {
  const src = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
  const part = src.slice(src.indexOf('  // Devices: what a frame'), src.indexOf('  // Sensors: a frame')) + '\n;this.supports = supports;';
  const window = new EventTarget(), document = Object.assign(new EventTarget(), { hidden: false }), parent = {}, said: Record<string, unknown>[] = [];
  const ctx: Record<string, any> = { window, document, parent, navigator, EventTarget, Event, DeviceOrientationEvent: class {}, ADD: EventTarget.prototype.addEventListener, say: (m: object) => said.push(m as Record<string, unknown>), focused: false };
  runInNewContext(part, ctx);
  const app = (data: object, source: unknown = parent) => { window.dispatchEvent(Object.assign(new Event('message'), { data, source })); };
  return { said, app, supports: ctx.supports as (n: string) => boolean, wake: navigator.wakeLock as any, focus: (on = true) => { ctx.focused = on; app({ tiffin: 'inside', on }); }, away: () => { document.hidden = true; document.dispatchEvent(new Event('visibilitychange')); document.hidden = false; document.dispatchEvent(new Event('visibilitychange')); } };
}

describe('the page\'s side of the devices', () => {
  it('says at once what this phone has, and nothing of what it does not know', () => {
    expect(['wakeLock', 'sensors', 'bluetooth', 'constructor'].map(page().supports)).toEqual([true, true, false, false]);
    const old = page({ maxTouchPoints: 0 }); expect(['wakeLock', 'sensors'].map(old.supports)).toEqual([false, false]); expect(old.wake).toBeUndefined();
  });
  it('gives the page its sentinel wherever it plays, and asks the app in Focus alone, each time it begins', async () => {
    const p = page(), s = await p.wake.request('screen'); expect([s.type, s.released, p.said.length]).toEqual(['screen', false, 0]);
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

it('no page is given a device by its frame, and an agent is told how to ask', () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  for (const f of ['../web/src/Pages.tsx', '../web/src/InPlace.tsx']) expect(read(f)).not.toMatch(/allow="[^"]*(?:screen-wake-lock|camera|microphone|geolocation|web-share|clipboard)/);
  expect(FRAME.in_the_page.phone).toMatch(/tiffin\.supports\(name\).*wakeLock/);
});
