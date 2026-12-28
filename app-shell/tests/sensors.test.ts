import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { FRAME } from '../src/connector/frame.js';
import { playHeaders } from '../src/play/serve.js';
import { sensorRelay, type Host } from '../web/src/sensors.js';

/*
 * A game steered by tilting the phone (web/src/sensors.ts; the bridge's Sensors): the app hears the sensors a page's frame is
 * not given, and hands them to the page played in Focus alone. In a browser: tests/sensors.e2e.mjs.
 */
const TILT = { alpha: 1, beta: 20, gamma: -5, absolute: false };
function phone(ask?: () => Promise<string>) {
  const target = new EventTarget(), heard: string[] = [], clock = { now: 1000 };
  let asked = 0, sends = !ask;
  const host = {
    addEventListener: (t: string, f: (e: Event) => void) => { heard.push(t); target.addEventListener(t, f); },
    removeEventListener: (t: string, f: (e: Event) => void) => { heard.splice(heard.indexOf(t), 1); target.removeEventListener(t, f); },
    document: { hidden: false }, performance: { now: () => clock.now },
    ...(ask ? { DeviceOrientationEvent: { requestPermission: () => { asked++; return ask().then((s) => { sends = s === 'granted'; return s; }); } } } : {}),
  };
  const got: Record<string, unknown>[] = [], relay = sensorRelay(host as Host, (m) => got.push(m as Record<string, unknown>));
  /** The browser sends a reading, where it may. */
  const tilt = (ms = 20, v: object = TILT) => { clock.now += ms; if (sends) target.dispatchEvent(Object.assign(new Event('deviceorientation'), v)); };
  return { host, unasked: () => { sends = true; }, relay, got, heard, tilt, asked: () => asked, readings: () => got.filter((m) => m.tiffin === 'sensor') };
}
const soon = () => new Promise((r) => setTimeout(r));

describe('the app\'s side of the sensors', () => {
  it('hears nothing until the page in Focus listens, and hands it the values then', () => {
    const p = phone();
    p.relay.heard({ want: ['orientation'] }); expect(p.heard).toEqual([]);
    p.relay.play('pg_a'); expect(p.heard).toEqual([]);
    p.relay.heard({ want: ['orientation', 'camera'] }); expect(p.heard).toEqual(['deviceorientation']);
    p.tilt(); expect(p.readings()).toEqual([{ tiffin: 'sensor', kind: 'orientation', v: TILT }]);
    p.relay.heard({ want: [] }); expect(p.heard).toEqual([]);
  });
  it('stops under a sheet or the pause menu and goes on after, though the page asked while it was covered', () => {
    const p = phone(); p.relay.hold(true); p.relay.play('pg_a'); p.relay.heard({ want: ['orientation'] });
    expect(p.heard).toEqual([]); p.relay.hold(false); expect(p.heard).toEqual(['deviceorientation']);
    p.relay.hold(true); p.tilt(); expect(p.readings()).toEqual([]);
  });
  it('gives the next page nothing of what the one before wanted, and none out of Focus or out of sight', () => {
    const p = phone(); p.relay.play('pg_a'); p.relay.heard({ want: ['orientation'] });
    p.host.document.hidden = true; p.tilt(); expect(p.readings()).toEqual([]);
    p.relay.play('pg_b'); expect(p.heard).toEqual([]);
    p.relay.heard({ want: ['orientation'] }); p.relay.play(null); expect(p.heard).toEqual([]);
  });
  it('sends at most 60 a second, and all of a sensor that keeps 60 itself, unevenly', () => {
    const fast = phone(); fast.relay.play('pg_a'); fast.relay.heard({ want: ['orientation'] });
    for (let i = 0; i < 200; i++) fast.tilt(5);
    expect(fast.readings().length).toBeLessThanOrEqual(61); expect(fast.readings().length).toBeGreaterThan(55);
    const even = phone(); even.relay.play('pg_a'); even.relay.heard({ want: ['orientation'] });
    for (let i = 0; i < 60; i++) even.tilt(i % 2 ? 14 : 20);
    expect(even.readings().length).toBeGreaterThanOrEqual(58);
  });
  it('on an iPhone asks in the same breath as the tap, once for the app, for every page after', async () => {
    const p = phone(async () => 'granted'); p.relay.play('pg_a');
    p.relay.heard({ want: ['orientation'] }); p.tilt(); expect([p.asked(), p.readings().length]).toEqual([0, 0]);
    p.relay.heard({ want: ['orientation'], ask: true }); expect(p.asked()).toBe(1);
    p.relay.heard({ want: ['orientation'], ask: true }); await soon();
    p.tilt(); expect(p.asked()).toBe(1); expect(p.readings()).toHaveLength(1); expect(p.got).toContainEqual({ tiffin: 'sensors', state: 'granted' });
    const next = sensorRelay(p.host as Host, () => undefined); next.play('pg_b'); next.heard({ want: ['orientation'], ask: true }); await soon();
    expect(p.asked()).toBe(1);
  });
  it('asks nothing where the readings come unasked, though the browser could be asked (Chrome)', async () => {
    const p = phone(async () => 'prompt'); p.unasked(); p.relay.play('pg_a'); p.relay.heard({ want: ['orientation'] });
    // One empty reading is how a browser says it has no sensor: it is no leave.
    p.tilt(20, { alpha: null, beta: null, gamma: null, absolute: false }); expect(p.got).not.toContainEqual({ tiffin: 'sensors', state: 'granted' });
    p.tilt(); expect(p.got).toContainEqual({ tiffin: 'sensors', state: 'granted' });
    p.relay.heard({ want: ['orientation'], ask: true }); await soon(); expect(p.asked()).toBe(0); p.tilt(); expect(p.readings()).toHaveLength(3);
  });
  it('takes a question left open for no answer: asks no more, and still hands on readings that come', async () => {
    const p = phone(async () => 'prompt'); p.relay.play('pg_a');
    for (let i = 0; i < 2; i++) { p.relay.heard({ want: ['orientation'], ask: true }); await soon(); }
    expect(p.asked()).toBe(1); expect(p.got.at(-1)).toEqual({ tiffin: 'sensors', state: 'denied' });
    p.relay.play('pg_b'); p.relay.heard({ want: ['orientation'] }); p.unasked(); p.tilt();
    expect(p.readings()).toHaveLength(1); expect(p.got).toContainEqual({ tiffin: 'sensors', state: 'granted' });
  });
  it('keeps a no, says it to the page, and never asks again', async () => {
    const p = phone(async () => 'denied'); p.relay.play('pg_a');
    for (let i = 0; i < 3; i++) { p.relay.heard({ want: ['orientation'], ask: true }); await soon(); }
    expect([p.asked(), p.heard.length]).toEqual([1, 0]); expect(p.got.at(-1)).toEqual({ tiffin: 'sensors', state: 'denied' });
  });
  it('asks again on the next tap where there was no tap to ask with, and never while covered', async () => {
    let tap = false;
    const p = phone(() => (tap ? Promise.resolve('granted') : Promise.reject(new Error('NotAllowedError')))); p.relay.play('pg_a');
    p.relay.hold(true); p.relay.heard({ want: ['orientation'], ask: true }); expect(p.asked()).toBe(0);
    p.relay.hold(false); p.relay.heard({ want: ['orientation'], ask: true }); await soon(); expect(p.got.at(-1)).toEqual({ tiffin: 'sensors', state: 'ask' });
    tap = true; p.relay.heard({ want: ['orientation'], ask: true }); await soon(); p.tilt(); expect(p.readings()).toHaveLength(1);
  });
});

/** The bridge's own part, run on a window of its own. */
function page(iphone = false) {
  const src = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
  const part = src.slice(src.indexOf('  // Sensors: a frame'), src.indexOf('  // Whether the page is on the stage now'));
  class Target extends EventTarget {}
  const window = new Target() as EventTarget & Record<string, any>, parent = {}, said: Record<string, unknown>[] = [];
  Object.assign(window, { ondeviceorientation: null, ondevicemotion: null });
  for (const k of ['DeviceOrientationEvent', 'DeviceMotionEvent']) window[k] = Object.assign(class extends Event {}, iphone ? { requestPermission: () => Promise.reject(new Error('the frame\'s own')) } : {});
  const ctx = { window, parent, EventTarget: Target, Event, DOMException, ADD: EventTarget.prototype.addEventListener, dispatchEvent: (e: Event) => window.dispatchEvent(e), say: (m: Record<string, unknown>) => said.push(JSON.parse(JSON.stringify(m)) as Record<string, unknown>), focused: false };
  // The class above inherits: the bridge writes its own over it, and Node's EventTarget is left as it was.
  runInNewContext(part, ctx);
  const app = (data: object, source: unknown = parent) => { window.dispatchEvent(Object.assign(new Event('message'), { data, source })); };
  return { window, said, app, focus: () => { ctx.focused = true; app({ tiffin: 'inside', on: true }); }, tilt: (source?: unknown) => app({ tiffin: 'sensor', kind: 'orientation', v: TILT }, source) };
}

describe('the page\'s side of the sensors', () => {
  it('says what it listens for as Focus begins and as it changes, and nothing before', () => {
    const p = page(), f = () => undefined;
    p.window.addEventListener('deviceorientation', f); expect(p.said).toEqual([]);
    p.focus(); expect(p.said.at(-1)).toEqual({ tiffin: 'sensors', want: ['orientation'], ask: false });
    p.window.ondevicemotion = f; expect(p.said.at(-1)).toMatchObject({ want: ['orientation', 'motion'] });
    p.window.ondevicemotion = null; p.window.removeEventListener('deviceorientation', f); expect(p.said.at(-1)).toMatchObject({ want: [] });
  });
  it('gives the page the standard event, by a listener and by on<event>, from the app alone and in Focus alone', () => {
    const p = page(), got: any[] = [];
    p.window.addEventListener('deviceorientation', (e: Event) => got.push(e)); p.window.ondeviceorientation = (e: Event) => got.push(e);
    p.tilt(); expect(got).toEqual([]);
    p.focus(); p.tilt({}); expect(got).toEqual([]);
    p.tilt(); expect(got.map((e) => [e.type, e.beta, e.gamma, e instanceof p.window.DeviceOrientationEvent])).toEqual([['deviceorientation', 20, -5, true], ['deviceorientation', 20, -5, true]]);
  });
  it('stops wanting after a listener heard once, or let go by its signal', () => {
    const p = page(), stop = new AbortController(); p.focus();
    p.window.addEventListener('deviceorientation', () => undefined, { once: true }); p.tilt(); expect(p.said.at(-1)).toMatchObject({ want: [] });
    p.window.addEventListener('devicemotion', () => undefined, { signal: stop.signal }); expect(p.said.at(-1)).toMatchObject({ want: ['motion'] });
    stop.abort(); expect(p.said.at(-1)).toMatchObject({ want: [] });
  });
  it('adds no requestPermission where the browser has none: such a game shows no button to allow it', () => {
    expect(page().window.DeviceOrientationEvent.requestPermission).toBeUndefined();
  });
  it('answers the page\'s own requestPermission with what the person said, and turns it away with no tap to ask with', async () => {
    const p = page(true); await expect(p.window.DeviceOrientationEvent.requestPermission()).rejects.toMatchObject({ name: 'NotAllowedError' });
    p.focus(); const a = p.window.DeviceOrientationEvent.requestPermission(), b = p.window.DeviceMotionEvent.requestPermission();
    expect(p.said.at(-1)).toMatchObject({ ask: true }); p.app({ tiffin: 'sensors', state: 'denied' });
    expect([await a, await b, await p.window.DeviceMotionEvent.requestPermission()]).toEqual(['denied', 'denied', 'denied']);
    expect(p.said.filter((m) => m.ask)).toHaveLength(2);
  });
});

it('no page is given the sensors, or an origin, by its frame', () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  for (const f of ['../web/src/Pages.tsx', '../web/src/InPlace.tsx']) expect(read(f)).not.toMatch(/allow="[^"]*(?:gyroscope|accelerometer|magnetometer)|sandbox="[^"]*allow-same-origin/);
  expect(playHeaders('https://app.tiffin.club').get('content-security-policy')).toMatch(/^sandbox allow-scripts allow-pointer-lock;/);
  expect(FRAME.in_the_page.tilt).toMatch(/requestPermission\(\).*also plays by touch/);
});
