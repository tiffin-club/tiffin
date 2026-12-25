/*
 * What of the phone a page may have held on for it. A page plays in a frame with no origin of its own (src/play/serve.ts), and
 * a browser gives such a frame none of this, so the app holds it: for the one page played in Focus, while nothing covers it and
 * the app is in sight. Covered, paused or put away, it is turned off, and on again after; the next page, or the same page
 * loaded again, starts with nothing. The page asks with the browser's own names (src/play/bridge.client.js, Devices).
 * What is done once, sharing and copying, is done in the person's tap or not at all: a tap in the page's frame is the app's too.
 * The motion sensors are heard and not held, and have their own relay (sensors.ts).
 */
import { buzzer } from './buzz.js';
import { copiedOf, sharedOf, type Shared } from './share.js';

type Heard = { addEventListener(type: string, f: () => void): void; removeEventListener(type: string, f: () => void): void };
type Lock = Heard & { release(): Promise<void> };
export interface Phone {
  document: Heard & { hidden: boolean };
  navigator: {
    wakeLock?: { request(type: 'screen'): Promise<Lock> };
    userActivation?: { isActive: boolean };
    share?(what: Shared): Promise<void>;
    canShare?(what: Shared): boolean;
    clipboard?: { writeText(text: string): Promise<void> };
    vibrate?(pattern: number[]): boolean;
  };
  performance: { now(): number };
  matchMedia(query: string): { matches: boolean };
}

/** Turns one thing on and gives the way to turn it off. `lost`: the phone let it go by itself. It throws where the phone would not. */
type Turn = (phone: Phone, lost: () => void) => Promise<() => void>;
const TURNS = {
  awake: async ({ navigator }, lost) => {
    if (!navigator.wakeLock) throw new Error('no wake lock');
    const lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', lost);
    return () => { lock.removeEventListener('release', lost); void lock.release().catch(() => undefined); };
  },
} satisfies Record<string, Turn>;
type Of = keyof typeof TURNS;
const isOf = (x: unknown): x is Of => typeof x === 'string' && Object.hasOwn(TURNS, x);

/** Done once, in a tap. It throws, by a name the page is told, where it may not or could not. */
type Act = (phone: Phone, m: Said, link: string) => Promise<void>;
const no = (name: string): never => { throw Object.assign(new Error(name), { name }); };
const ACTS = {
  share: async ({ navigator }, m, link) => {
    const what = sharedOf(m, link) ?? no('TypeError');
    if (!navigator.share || (what.files && !navigator.canShare?.(what))) no('TypeError');
    await navigator.share!(what);
  },
  copy: async ({ navigator }, m, link) => { await (navigator.clipboard ?? no('NotAllowedError')).writeText(copiedOf(m.text, link) ?? no('NotAllowedError')); },
} satisfies Record<string, Act>;
const isAct = (x: unknown): x is keyof typeof ACTS => typeof x === 'string' && Object.hasOwn(ACTS, x);
/** The browser's own names for why not, which a page may tell apart: AbortError is a sheet the person closed. */
const NAMES = ['AbortError', 'NotAllowedError', 'InvalidStateError', 'DataError', 'TypeError'];

type Said = { doc?: unknown; of?: unknown; on?: unknown; n?: unknown; title?: unknown; text?: unknown; url?: unknown; files?: unknown; pattern?: unknown };

export interface PhoneRelay {
  /** The page played in Focus, or none. What the page before it wanted is off and forgotten. */
  play(page: string | null): void;
  /** Something is over the page, or the pause menu holds it. */
  hold(on: boolean): void;
  /** The page is loaded again from its start. */
  anew(): void;
  /** What the page on stage said (the bridge's 'device'). */
  heard(m: Said): void;
}

/** The phone's devices for one stage. `post` reaches the page on it; `link` is the address that opens it. */
export function phoneRelay(phone: Phone, post: (m: object) => void, link: () => string): PhoneRelay {
  let page: string | null = null, held = false, doc: unknown = null;
  /** What the page wants; its run is what is on for it now, or on its way. A run that has ended turns itself off however late it comes. */
  const wants = new Map<Of, { run: { ended: boolean; off?: () => void } | null }>();
  const end = (w: { run: { ended: boolean; off?: () => void } | null }): void => { const run = w.run; w.run = null; if (run) { run.ended = true; run.off?.(); } };
  const buzz = buzzer((p) => phone.navigator.vibrate?.(p), () => phone.performance.now());
  const sees = (): boolean => page !== null && !held && !phone.document.hidden;
  const set = (): void => {
    const live = sees();
    if (!live) buzz.stop();
    for (const [of, w] of wants) {
      if (!live) { end(w); continue; }
      if (w.run) continue;
      const run: { ended: boolean; off?: () => void } = w.run = { ended: false };
      const lost = (): void => {
        if (run.ended) return;
        // Put away, the browser may let go before it says it is hidden: that is a pause, and it comes back after.
        end(w);
        if (phone.document.hidden) return;
        wants.delete(of); post({ tiffin: 'device', of, off: true });
      };
      void TURNS[of](phone, lost).then((off) => { if (run.ended) off(); else run.off = off; }, lost);
    }
  };
  const once = (of: keyof typeof ACTS, m: Said): void => {
    const from = doc, was = page;
    const tell = (said: object): void => { if (doc === from && page === was) post({ tiffin: 'device', n: m.n, ...said }); };
    const may = sees() && phone.navigator.userActivation?.isActive !== false;
    // Begun in this same breath: a tap is spent by waiting.
    void (may ? ACTS[of](phone, m, link()) : Promise.reject(new Error('no tap')))
      .then(() => tell({ ok: true }), (e: { name?: string }) => tell({ ok: false, error: NAMES.includes(e?.name ?? '') ? e.name : 'NotAllowedError' }));
  };
  const forget = (): void => { wants.forEach(end); wants.clear(); buzz.stop(); doc = null; };
  return {
    play(id) {
      if (id === page) return;
      if (page === null) phone.document.addEventListener('visibilitychange', set);
      else if (id === null) phone.document.removeEventListener('visibilitychange', set);
      page = id; forget();
    },
    hold(h) { held = h; set(); },
    anew: forget,
    heard(m) {
      if (page === null) return;
      if (m.of === 'gone') { if (m.doc === doc) forget(); return; }
      if (m.doc !== doc) { forget(); doc = m.doc; }
      if (isAct(m.of) && typeof m.n === 'number') { once(m.of, m); return; }
      // Nothing where the person asked for less motion, as with the app's own feels.
      if (m.of === 'buzz') { if (sees() && !phone.matchMedia('(prefers-reduced-motion: reduce)').matches) buzz.play(m.pattern); return; }
      if (!isOf(m.of)) return;
      const w = wants.get(m.of);
      if (m.on === true && !w) wants.set(m.of, { run: null });
      else if (m.on !== true && w) { end(w); wants.delete(m.of); }
      set();
    },
  };
}
