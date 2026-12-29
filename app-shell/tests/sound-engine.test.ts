import { describe, expect, it, vi } from 'vitest';
import { armChrome, curtainSound, tapSound } from '../web/src/sound/chrome.js';
import { AIR_FADE, AIR_LEVEL, LEVEL, MUTED_KEY, createSound, type Deps } from '../web/src/sound/engine.js';
import { airOf } from '../web/src/sound/air.js';
import { AIRS } from '../src/sound/synth.js';

/*
 * The sound engine and the app chrome (web/src/sound), on a stand-in for the browser's AudioContext. Browser code, so
 * it is type-checked with the web build (tsconfig.web-tests.json) and not the worker's, as tests/meanwhile.test.ts is.
 */
/** A Web Audio context as far as the engine touches it: it keeps what was drawn, and wakes only as a test lets it. */
function world(over: { resumeTo?: 'running' | 'suspended'; store?: Record<string, string>; present?: Record<string, number>; rand?: () => number } = {}) {
  const drawn = { osc: [] as { frequency: { first: number } }[], src: [] as { buffer: unknown; loop?: boolean; stop: ReturnType<typeof vi.fn> }[], filters: 0, gains: [] as { gain: { ramps: [number, number][] } }[] };
  const param = () => {
    const p = { value: 0, first: 0, ramps: [] as [number, number][], setValueAtTime: (v: number) => { if (!p.first) p.first = v; }, cancelScheduledValues: () => undefined, linearRampToValueAtTime: (v: number, t: number) => { p.ramps.push([v, t]); }, exponentialRampToValueAtTime: () => undefined };
    return p;
  };
  const node = (): Record<string, unknown> => ({ connect: (n: unknown) => n, start: vi.fn(), stop: vi.fn() });
  let wake = over.resumeTo ?? 'running';
  const ctx = {
    state: 'suspended', currentTime: 0, sampleRate: 8000, destination: { dest: true },
    createGain: () => { const g = { ...node(), gain: param() }; drawn.gains.push(g as never); return g; },
    createOscillator: () => { const o = { ...node(), type: '', frequency: param() }; drawn.osc.push(o as never); return o; },
    createBiquadFilter: () => { drawn.filters++; return { ...node(), type: '', Q: { value: 0 }, frequency: param() }; },
    createBufferSource: () => { const s = { ...node(), buffer: null as unknown, loop: false }; drawn.src.push(s as never); return s; },
    createBuffer: (_c: number, n: number) => ({ length: n, getChannelData: () => new Float32Array(n) }),
    decodeAudioData: vi.fn(async (b: unknown) => ({ decoded: b })),
    resume: vi.fn(async () => { ctx.state = wake; }),
  };
  const store = { ...(over.store ?? {}) } as Record<string, string>;
  let t = 1000;
  const make = vi.fn(() => ctx as unknown as AudioContext);
  const get = vi.fn(async () => new ArrayBuffer(4));
  const deps: Deps = { make, get, store: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, rand: over.rand ?? (() => 0.5), now: () => t, ...(over.present ? { present: over.present } : {}) };
  return { sound: createSound(deps), ctx, drawn, store, make, get, tick: (ms: number) => { t += ms; }, wakeWith: (s: 'running' | 'suspended') => { wake = s; } };
}

describe('the sound engine', () => {
  it('keeps the master level low: the sounds are felt before they are heard', () => {
    expect(LEVEL).toBeLessThanOrEqual(0.35);
  });

  it('makes no context before a gesture, and plays nothing before one', () => {
    const w = world();
    expect(w.sound.play('tick')).toBe(false);
    expect(w.make).not.toHaveBeenCalled();
    expect(w.sound.air()).toBe('none');
    expect(w.drawn.osc).toHaveLength(0);
  });

  it('wakes on the first gesture on the app, stops listening once it runs, and primes iOS with a silent buffer', async () => {
    const w = world(), target = new EventTarget();
    w.sound.arm(target);
    target.dispatchEvent(new Event('touchend'));
    await vi.waitFor(() => expect(w.sound.air()).toBe('running'));
    expect(w.make).toHaveBeenCalledTimes(1);
    expect(w.ctx.resume).toHaveBeenCalledTimes(1);
    expect(w.drawn.src).toHaveLength(1);
    target.dispatchEvent(new Event('click'));
    target.dispatchEvent(new Event('keydown'));
    expect(w.ctx.resume).toHaveBeenCalledTimes(1);
  });

  it('keeps listening when a gesture did not wake it (iOS does not count a pointerdown), and wakes on the next', async () => {
    const w = world({ resumeTo: 'suspended' }), target = new EventTarget();
    w.sound.arm(target);
    target.dispatchEvent(new Event('pointerdown'));
    await vi.waitFor(() => expect(w.ctx.resume).toHaveBeenCalledTimes(1));
    expect(w.sound.air()).toBe('suspended');
    w.wakeWith('running');
    target.dispatchEvent(new Event('touchend'));
    await vi.waitFor(() => expect(w.sound.air()).toBe('running'));
    expect(w.make).toHaveBeenCalledTimes(1);
  });

  it('plays the synth for a slot with no file: noise through a filter, and a knock whose parts are not in tune', async () => {
    const w = world();
    await w.sound.unlock();
    w.drawn.src.length = 0;
    expect(w.sound.play('knock')).toBe(true);
    // two knuckles: two noise bursts, and two knocks of three parts each
    expect(w.drawn.src).toHaveLength(2);
    expect(w.drawn.osc).toHaveLength(6);
    expect(w.drawn.filters).toBe(2);
  });

  it('alternates the two takes of a sound, and lets the same sound sound again only after a moment', async () => {
    const w = world();
    await w.sound.unlock();
    expect(w.sound.play('tick')).toBe(true);
    const first = w.drawn.osc[0]!.frequency.first;
    expect(w.sound.play('tick')).toBe(false);
    w.tick(60);
    expect(w.sound.play('tick')).toBe(true);
    expect(Math.abs(w.drawn.osc.at(-3)!.frequency.first - first)).toBeGreaterThan(50);
    w.tick(60);
    w.sound.play('tick');
    expect(w.drawn.osc.at(-3)!.frequency.first).toBeCloseTo(first, 5);
  });

  it('plays the decoded file of a slot that has one, and the synth for the rest', async () => {
    const w = world({ present: { flip: 900 } });
    await w.sound.unlock();
    await vi.waitFor(() => expect(w.ctx.decodeAudioData).toHaveBeenCalledTimes(1));
    expect(w.get).toHaveBeenCalledWith('/sounds/sfx/flip.mp3');
    w.drawn.src.length = 0; w.drawn.osc.length = 0;
    expect(w.sound.play('flip')).toBe(true);
    expect(w.drawn.osc).toHaveLength(0);
    expect(w.drawn.src[0]!.buffer).toEqual({ decoded: expect.any(ArrayBuffer) });
    w.sound.play('thud');
    expect(w.drawn.osc.length).toBeGreaterThan(0);
  });

  it('is on by default and quiet, and a mute is kept on the device and silences everything', async () => {
    const w = world();
    expect(w.sound.muted).toBe(false);
    await w.sound.unlock();
    const told = vi.fn();
    w.sound.subscribe(told);
    w.sound.setMuted(true);
    expect(w.store[MUTED_KEY]).toBe('1');
    expect(told).toHaveBeenCalledTimes(1);
    w.sound.setMuted(true);
    expect(told).toHaveBeenCalledTimes(1);
    w.drawn.osc.length = 0;
    expect(w.sound.play('drop')).toBe(false);
    expect(w.drawn.osc).toHaveLength(0);
    expect(world({ store: { [MUTED_KEY]: '1' } }).sound.muted).toBe(true);
    w.sound.setMuted(false);
    expect(w.store[MUTED_KEY]).toBe('0');
    expect(w.sound.play('drop')).toBe(true);
  });

  it('plays only the names of the catalog', async () => {
    const w = world();
    await w.sound.unlock();
    expect(w.sound.play('boom' as never)).toBe(false);
    expect(w.sound.play('__proto__' as never)).toBe(false);
  });
});

describe('the app chrome', () => {
  it('gives a tap a tick, a switch or a choice a pick, the page turn its flip, and a chosen silence none', () => {
    const el = (a: Record<string, string>) => ({ getAttribute: (n: string) => a[n] ?? null });
    expect(tapSound(el({}))).toBe('tick');
    expect(tapSound(el({ role: 'switch' }))).toBe('pick');
    expect(tapSound(el({ role: 'radio' }))).toBe('pick');
    expect(tapSound(el({ 'data-sound': 'flip' }))).toBe('flip');
    expect(tapSound(el({ 'data-sound': 'none' }))).toBeNull();
    expect(tapSound(el({ 'data-sound': 'bang' }))).toBeNull();
  });

  it('slides the curtain open and sweeps it closed, and leaves its leaning in by itself silent', () => {
    expect(curtainSound('closed', 'open')).toBe('slide');
    expect(curtainSound('peek', 'open')).toBe('slide');
    expect(curtainSound('open', 'closed')).toBe('sweep');
    expect(curtainSound('closed', 'peek')).toBeNull();
    expect(curtainSound('peek', 'closed')).toBeNull();
    expect(curtainSound('open', 'open')).toBeNull();
  });

  it('listens for the first touch on the app window, and for taps, and lets go of both', () => {
    const adds: string[] = [], removes: string[] = [];
    const win = { addEventListener: (e: string) => adds.push(e), removeEventListener: (e: string) => removes.push(e) } as unknown as Window;
    const off = armChrome(win);
    expect(adds).toEqual(expect.arrayContaining(['pointerdown', 'touchend', 'keydown', 'click']));
    off();
    expect(removes).toEqual(expect.arrayContaining(['pointerdown', 'touchend', 'keydown', 'click']));
  });
});

describe('the air', () => {
  const sources = (w: ReturnType<typeof world>) => w.drawn.src.filter((x) => x.loop);

  it('is quiet: well under the sounds it sits beneath, and its swell slower than a pulse', () => {
    expect(AIR_LEVEL * LEVEL).toBeLessThanOrEqual(0.08);
    for (const beds of Object.values(AIRS)) {
      expect(beds.reduce((n, b) => n + b.gain, 0)).toBeLessThanOrEqual(0.8);
      for (const b of beds) { expect(b.swell.rate).toBeLessThan(2); expect(b.swell.depth).toBeLessThanOrEqual(1); }
    }
  });

  it('keeps nothing before a gesture, and begins what was wanted as soon as one wakes the sound', async () => {
    const w = world();
    w.sound.ambience('night');
    expect(w.make).not.toHaveBeenCalled();
    expect(w.sound.breathing()).toBeNull();
    await w.sound.unlock();
    expect(w.sound.breathing()).toBe('night');
    // one looped bed of noise and one slow swell for each of its beds
    expect(sources(w)).toHaveLength(AIRS.night.length);
    expect(w.drawn.osc).toHaveLength(AIRS.night.length);
  });

  it('crossfades from one air to the next in 300 ms: the old one down and stopped, the new one up', async () => {
    const w = world();
    await w.sound.unlock();
    // the first gain an air makes is its own, the one its crossfade rides on
    let from = w.drawn.gains.length;
    w.sound.ambience('wind');
    const wind = w.drawn.gains[from]!, windSrc = sources(w);
    expect(wind.gain.ramps.at(-1)).toEqual([AIR_LEVEL, AIR_FADE]);
    from = w.drawn.gains.length;
    w.sound.ambience('water');
    expect(AIR_FADE).toBeCloseTo(0.3);
    expect(wind.gain.ramps.at(-1)![0]).toBe(0);
    expect(wind.gain.ramps.at(-1)![1]).toBeCloseTo(AIR_FADE);
    for (const s of windSrc) expect(s.stop).toHaveBeenCalledWith(expect.closeTo(AIR_FADE + 0.05, 5));
    expect(w.drawn.gains[from]!.gain.ramps.at(-1)).toEqual([AIR_LEVEL, AIR_FADE]);
    expect(w.sound.breathing()).toBe('water');
  });

  it('is not begun again for the air it already keeps', async () => {
    const w = world();
    await w.sound.unlock();
    w.sound.ambience('city');
    const n = w.drawn.src.length;
    w.sound.ambience('city');
    expect(w.drawn.src).toHaveLength(n);
  });

  it('goes quiet while muted and comes back when unmuted', async () => {
    const w = world();
    await w.sound.unlock();
    w.sound.ambience('wind');
    w.sound.setMuted(true);
    expect(w.sound.breathing()).toBeNull();
    w.sound.ambience('water');
    expect(w.sound.breathing()).toBeNull();
    w.sound.setMuted(false);
    expect(w.sound.breathing()).toBe('water');
    w.sound.ambience(null);
    expect(w.sound.breathing()).toBeNull();
  });

  it('plays a file for an air when there is one, looped, with no synth swell', async () => {
    const w = world({ present: { wind: 60000 } });
    await w.sound.unlock();
    await vi.waitFor(() => expect(w.ctx.decodeAudioData).toHaveBeenCalled());
    w.drawn.osc.length = 0;
    w.sound.ambience('wind');
    expect(w.drawn.osc).toHaveLength(0);
    expect(sources(w).at(-1)!.buffer).toEqual({ decoded: expect.anything() });
  });

  it('is the page\'s where it asked, none where it asked for none, and else the tone\'s only when that air has a file (the dark look only)', () => {
    const all = () => true;
    expect(airOf(null, 'espresso', 'dark', all)).toBe('wind');
    expect(airOf(null, 'navy', 'dark', all)).toBe('water');
    expect(airOf(null, undefined, 'dark', all)).toBe('city');
    expect(airOf(null, 'navy', 'light', all)).toBeNull();
    expect(airOf('night', 'navy', 'dark', all)).toBe('night');
    expect(airOf('night', 'navy', 'light', all)).toBe('night');
    expect(airOf('off', 'navy', 'dark', all)).toBeNull();
    // the synth's noise is a stand-in: with no file for an air, the tone keeps none, and a page's own request still sounds
    expect(airOf(null, 'navy', 'dark', () => false)).toBeNull();
    expect(airOf('wind', 'navy', 'dark', () => false)).toBe('wind');
  });

  it('keeps no air by default while no air has a file, so a person who asked for nothing hears none', () => {
    expect(airOf(null, 'graphite', 'dark')).toBeNull();
    expect(airOf(null, 'aubergine', 'dark')).toBeNull();
  });
});
