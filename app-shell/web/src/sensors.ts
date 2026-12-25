/*
 * How a page is steered by tilting the phone. A page plays in a frame with no origin of its own (src/play/serve.ts), and a
 * browser gives such a frame no motion sensors, so the app hears them and hands them on: to the one page being played in
 * Focus, while that page listens and nothing covers it, at most 60 times a second. The bridge makes the page's own standard
 * events of them (src/play/bridge.client.js, Sensors). On an iPhone the person is asked first, once for the app, on a tap in
 * the page: WebKit takes a message sent in a tap as that tap, so the ask is made as the message is heard and not later.
 * Whether a browser asks is known by its readings alone: Chrome has requestPermission too, and mostly sends them unasked.
 * So the app listens from the first, and a reading that came is the person's leave.
 */
export type Kind = 'orientation' | 'motion';
/** ask: not asked yet, or no tap to ask with. */
export type Leave = 'ask' | 'granted' | 'denied';

const KINDS: readonly Kind[] = ['orientation', 'motion'];
const STEP = 1000 / 60;

type Asks = { requestPermission?: () => Promise<string> } | undefined;
export interface Host {
  addEventListener(type: string, f: (e: Event) => void): void;
  removeEventListener(type: string, f: (e: Event) => void): void;
  document: { hidden: boolean };
  performance: { now(): number };
}

/** The person's leave, kept for as long as the app is open. One answer is for both sensors, as in WebKit. `put`: they were asked. */
interface Permission { state: Leave; put: boolean; pending: Promise<Leave> | null }
const kept = new WeakMap<Host, Permission>();
const askOf = (host: Host): (() => Promise<string>) | null => {
  const w = host as unknown as { DeviceOrientationEvent?: Asks; DeviceMotionEvent?: Asks };
  const C = [w.DeviceOrientationEvent, w.DeviceMotionEvent].find((c) => typeof c?.requestPermission === 'function');
  return C ? () => C.requestPermission!() : null;
};
function permissionOf(host: Host): Permission {
  let p = kept.get(host);
  if (!p) kept.set(host, p = { state: askOf(host) ? 'ask' : 'granted', put: false, pending: null });
  return p;
}
/** Asks the person, at most once, and says what the page is told: a question left open is a no to it, though readings may still come. */
function askFor(host: Host, p: Permission): Promise<Leave> {
  const told = (): Leave => (p.state === 'ask' && p.put ? 'denied' : p.state);
  if (told() !== 'ask') return Promise.resolve(told());
  return p.pending ??= askOf(host)!().then((s) => { p.put = true; if (p.state === 'ask' && (s === 'granted' || s === 'denied')) p.state = s; }, () => {
    // Refused for want of a tap, it was never put to the person, and the next tap may ask.
  }).then(() => { p.pending = null; return told(); });
}

type Turned = { alpha: number | null; beta: number | null; gamma: number | null };
type Moved = { x: number | null; y: number | null; z: number | null };
const xyz = (a: Moved | null): object | null => (a ? { x: a.x, y: a.y, z: a.z } : null);
const abc = (a: Turned): Turned => ({ alpha: a.alpha, beta: a.beta, gamma: a.gamma });
/** An event's values as a message can carry them. */
const VALUES: Record<Kind, (e: never) => object> = {
  orientation: (e: Turned & { absolute?: boolean; webkitCompassHeading?: number; webkitCompassAccuracy?: number }) => ({ ...abc(e), absolute: e.absolute === true,
    ...(e.webkitCompassHeading === undefined ? {} : { webkitCompassHeading: e.webkitCompassHeading, webkitCompassAccuracy: e.webkitCompassAccuracy }) }),
  motion: (e: { acceleration: Moved | null; accelerationIncludingGravity: Moved | null; rotationRate: Turned | null; interval: number }) => ({ acceleration: xyz(e.acceleration), accelerationIncludingGravity: xyz(e.accelerationIncludingGravity), rotationRate: e.rotationRate ? abc(e.rotationRate) : null, interval: e.interval }),
};

export interface Relay {
  /** The page played in Focus, or none. What the page before it wanted is forgotten. */
  play(page: string | null): void;
  /** Something is over the page, or the pause menu holds it. */
  hold(on: boolean): void;
  /** What the page on stage said: which it listens for now, and whether to ask the person. */
  heard(m: { want?: unknown; ask?: unknown }): void;
}

/** The relay of one stage. `post` reaches the page on it. */
export function sensorRelay(host: Host, post: (m: object) => void): Relay {
  let page: string | null = null, held = false, want: readonly Kind[] = [];
  const real = (v: object): boolean => Object.values(v).some((x) => typeof x === 'number' || (x !== null && typeof x === 'object' && real(x)));
  const say = (state: Leave): void => post({ tiffin: 'sensors', state });
  const leave = permissionOf(host), on = new Set<Kind>(), next: Record<Kind, number> = { orientation: 0, motion: 0 };
  const hear = Object.fromEntries(KINDS.map((kind) => [kind, (e: Event): void => {
    const now = host.performance.now();
    if (host.document.hidden || now < next[kind]) return;
    // Counted from when it was due, a sensor that keeps 60 a second itself loses none to its jitter.
    next[kind] = Math.max(next[kind] + STEP, now);
    const v = VALUES[kind](e as never);
    if (leave.state === 'ask' && real(kind === 'motion' ? { ...v, interval: null } : v)) { leave.state = 'granted'; say('granted'); }
    post({ tiffin: 'sensor', kind, v });
  }])) as Record<Kind, (e: Event) => void>;
  const set = (): void => {
    for (const kind of KINDS) {
      const should = page !== null && !held && leave.state !== 'denied' && want.includes(kind);
      if (should === on.has(kind)) continue;
      if (should) { on.add(kind); host.addEventListener('device' + kind, hear[kind]); } else { on.delete(kind); host.removeEventListener('device' + kind, hear[kind]); }
    }
  };
  return {
    play(id) { if (id === page) return; page = id; want = []; set(); },
    hold(h) { held = h; set(); },
    heard(m) {
      if (page === null) return;
      want = KINDS.filter((k) => Array.isArray(m.want) && m.want.includes(k));
      if (m.ask === true && held) say('ask');
      else if (m.ask === true) { const was = page; void askFor(host, leave).then((s) => { set(); if (page === was) say(s); }); }
      else if (leave.state !== 'ask') say(leave.state);
      set();
    },
  };
}
