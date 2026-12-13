import { PRESENT, SLOTS, VARIANTS, fileOf, isSfx, slotName, type Sfx } from '../../../src/sound/catalog.js';
import { RECIPES, type Layer } from '../../../src/sound/synth.js';

/*
 * The sound engine (CONTEXT.md, Sound): one AudioContext for the whole app, made on the person's first touch (a phone
 * refuses sound that starts by itself), and the sounds of the catalog played through it, quietly, unless the person has
 * muted them. A slot with a file plays the file; a slot without one is drawn by the synth (src/sound/synth.ts), so there
 * is never a silence for want of a file. Nothing here makes a context before a gesture, and nothing plays outside one
 * unless the context is already running, so the browser has nothing to warn about.
 */
export const MUTED_KEY = 'tiffin.muted';
/** The master level, under every sound: the app's sounds are felt before they are heard. */
export const LEVEL = 0.3;
/** What a gesture may wait for the context to wake before its sound is let go (ms), and how soon the same sound may sound again. */
const WAIT_MS = 250, SAME_MS = 40;
/** The gestures a browser counts as the person's own, one of which wakes the context (a touch's end, for iOS). */
const GESTURES = ['pointerdown', 'touchend', 'click', 'keydown'] as const;

export interface Deps {
  make(): AudioContext;
  store: Pick<Storage, 'getItem' | 'setItem'>;
  get(url: string): Promise<ArrayBuffer | null>;
  rand(): number;
  now(): number;
  /** The slots that have a file, with their lengths: the catalog's own unless a test says otherwise. */
  present?: Readonly<Record<string, number>>;
}

export type Air = 'none' | 'suspended' | 'running';

export interface Sound {
  readonly muted: boolean;
  setMuted(m: boolean): void;
  /** For useSyncExternalStore: told when the muted state changes. */
  subscribe(fn: () => void): () => void;
  /** Wakes the sound. Call it only inside a gesture; resolves true once the context runs. */
  unlock(): Promise<boolean>;
  /** Listens for the person's first gestures on `target` until one wakes the context; returns how to stop. */
  arm(target: EventTarget): () => void;
  /** Plays a sound of the catalog; true when it began now. Never throws, and never wakes the context by itself. */
  play(name: Sfx, o?: { volume?: number }): boolean;
  air(): Air;
  /** The context and the master gain, for what plays long (the air of a tone); null before the first gesture. */
  rig(): { ctx: AudioContext; out: AudioNode } | null;
}

export function createSound(deps: Deps): Sound {
  let ctx: AudioContext | null = null, master: GainNode | null = null, noise: AudioBuffer | null = null, primed = false;
  const buffers = new Map<string, AudioBuffer>();
  const last = new Map<Sfx, { at: number; take: number }>();
  const told = new Set<() => void>();
  const read = (): string | null => { try { return deps.store.getItem(MUTED_KEY); } catch { return null; } };
  let muted = read() === '1';

  const noiseOf = (c: AudioContext): AudioBuffer => {
    if (noise) return noise;
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = deps.rand() * 2 - 1;
    return noise;
  };

  /** One layer of a take, drawn at time `t`; `pitch` and `g` are the small differences that keep two knocks from being one. */
  const draw = (c: AudioContext, out: AudioNode, l: Layer, t: number, pitch: number, g: number): void => {
    if (l.kind === 'noise') {
      const src = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(), end = t + l.at + l.dur;
      src.buffer = noiseOf(c);
      f.type = l.filter; f.Q.value = l.q ?? 1;
      f.frequency.setValueAtTime(l.from * pitch, t + l.at);
      if (l.to !== undefined) f.frequency.exponentialRampToValueAtTime(l.to * pitch, end);
      a.gain.setValueAtTime(0.0001, t + l.at);
      a.gain.linearRampToValueAtTime(l.gain * g, t + l.at + (l.attack ?? 0.002));
      a.gain.exponentialRampToValueAtTime(0.0001, end);
      src.connect(f); f.connect(a); a.connect(out);
      src.start(t + l.at, deps.rand() * 0.4); src.stop(end + 0.02);
      return;
    }
    for (const [ratio, share] of l.partials) {
      const o = c.createOscillator(), a = c.createGain(), end = t + l.at + l.decay / Math.pow(ratio, 0.6);
      o.type = 'sine';
      o.frequency.setValueAtTime(l.freq * ratio * pitch, t + l.at);
      if (l.to !== undefined) o.frequency.exponentialRampToValueAtTime(l.to * ratio * pitch, end);
      a.gain.setValueAtTime(0.0001, t + l.at);
      a.gain.linearRampToValueAtTime(l.gain * share * g, t + l.at + 0.001);
      a.gain.exponentialRampToValueAtTime(0.0001, end);
      o.connect(a); a.connect(out);
      o.start(t + l.at); o.stop(end + 0.02);
    }
  };

  const render = (name: Sfx, volume: number): void => {
    if (!ctx || !master) return;
    const c = ctx, takes = VARIANTS[name], prev = last.get(name);
    // Two takes alternate, so the same sound never lands twice alike.
    const take = takes === 1 ? 0 : prev ? (prev.take + 1) % takes : Math.floor(deps.rand() * takes);
    last.set(name, { at: deps.now(), take });
    const t = c.currentTime + 0.005, g = (0.92 + deps.rand() * 0.08) * volume;
    const file = buffers.get(slotName(name, take));
    if (file) {
      const src = c.createBufferSource(), a = c.createGain();
      src.buffer = file; a.gain.value = g;
      src.connect(a); a.connect(master); src.start(t);
      return;
    }
    const pitch = 0.97 + deps.rand() * 0.06;
    for (const l of RECIPES[name][take]!) draw(c, master, l, t, pitch, g);
  };

  /** A silent one-sample buffer, played once: what iOS wants before it lets the context speak. */
  const prime = (c: AudioContext): void => {
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0);
  };
  const preload = async (c: AudioContext): Promise<void> => {
    await Promise.all(SLOTS.filter((s) => s in (deps.present ?? PRESENT)).map(async (slot) => {
      try {
        const bytes = await deps.get(fileOf(slot));
        if (bytes) buffers.set(slot, await c.decodeAudioData(bytes));
      } catch { /* a file that does not decode is a slot the synth keeps */ }
    }));
  };

  const unlock = async (): Promise<boolean> => {
    try {
      if (!ctx) {
        ctx = deps.make();
        master = ctx.createGain(); master.gain.value = LEVEL; master.connect(ctx.destination);
      }
      // resume() is called before anything is awaited: it must run inside the gesture.
      if (ctx.state !== 'running') await ctx.resume();
      if (ctx.state !== 'running') return false;
      if (!primed) { primed = true; prime(ctx); void preload(ctx); }
      return true;
    } catch { return false; }
  };

  return {
    get muted() { return muted; },
    setMuted(m) {
      if (m === muted) return;
      muted = m;
      try { deps.store.setItem(MUTED_KEY, m ? '1' : '0'); } catch { /* kept for this visit only */ }
      told.forEach((f) => f());
    },
    subscribe(fn) { told.add(fn); return () => { told.delete(fn); }; },
    unlock,
    arm(target) {
      const off = (): void => GESTURES.forEach((e) => target.removeEventListener(e, go, true));
      // A gesture that did not wake it (a pointerdown, which iOS does not count) leaves the listeners for the next.
      const go = (): void => { void unlock().then((ok) => { if (ok) off(); }); };
      GESTURES.forEach((e) => target.addEventListener(e, go, { capture: true, passive: true }));
      return off;
    },
    play(name, o = {}) {
      if (muted || !ctx || !isSfx(name)) return false;
      const at = deps.now(), prev = last.get(name);
      if (prev && at - prev.at < SAME_MS) return false;
      const volume = Math.min(1, Math.max(0, o.volume ?? 1));
      if (ctx.state === 'running') { try { render(name, volume); return true; } catch { return false; } }
      // Still waking, inside the gesture that asked for it: let the sound go when it runs, if that is soon.
      const c = ctx;
      void c.resume().then(() => { if (c.state === 'running' && deps.now() - at < WAIT_MS) render(name, volume); }, () => undefined);
      return false;
    },
    air: () => (ctx ? (ctx.state === 'running' ? 'running' : 'suspended') : 'none'),
    rig: () => (ctx && master ? { ctx, out: master } : null),
  };
}

/** The app's one engine, on the real browser. Nothing in it touches the browser until a gesture. */
export const sound: Sound = createSound({
  make: () => new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(),
  store: { getItem: (k) => globalThis.localStorage?.getItem(k) ?? null, setItem: (k, v) => globalThis.localStorage?.setItem(k, v) },
  get: (url) => fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null), () => null),
  rand: Math.random,
  now: () => performance.now(),
});
