/*
 * What of the phone a page may have held on for it. A page plays in a frame with no origin of its own (src/play/serve.ts), and
 * a browser gives such a frame none of this, so the app holds it: for the one page played in Focus, while nothing covers it and
 * the app is in sight. Covered, paused or put away, it is turned off, and on again after; the next page, or the same page
 * loaded again, starts with nothing. The page asks with the browser's own names (src/play/bridge.client.js, Devices).
 * The motion sensors are heard and not held, and have their own relay (sensors.ts).
 */
type Heard = { addEventListener(type: string, f: () => void): void; removeEventListener(type: string, f: () => void): void };
type Lock = Heard & { release(): Promise<void> };
export interface Phone {
  document: Heard & { hidden: boolean };
  navigator: { wakeLock?: { request(type: 'screen'): Promise<Lock> } };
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

export interface PhoneRelay {
  /** The page played in Focus, or none. What the page before it wanted is off and forgotten. */
  play(page: string | null): void;
  /** Something is over the page, or the pause menu holds it. */
  hold(on: boolean): void;
  /** The page is loaded again from its start. */
  anew(): void;
  /** What the page on stage said (the bridge's 'device'). */
  heard(m: { doc?: unknown; of?: unknown; on?: unknown }): void;
}

/** The phone's devices for one stage. `post` reaches the page on it. */
export function phoneRelay(phone: Phone, post: (m: object) => void): PhoneRelay {
  let page: string | null = null, held = false, doc: unknown = null;
  /** What the page wants; its run is what is on for it now, or on its way. A run that has ended turns itself off however late it comes. */
  const wants = new Map<Of, { run: { ended: boolean; off?: () => void } | null }>();
  const end = (w: { run: { ended: boolean; off?: () => void } | null }): void => { const run = w.run; w.run = null; if (run) { run.ended = true; run.off?.(); } };
  const set = (): void => {
    const live = page !== null && !held && !phone.document.hidden;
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
  const forget = (): void => { wants.forEach(end); wants.clear(); doc = null; };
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
      if (m.doc !== doc) { forget(); doc = m.doc; }
      if (!isOf(m.of)) return;
      const w = wants.get(m.of);
      if (m.on === true && !w) wants.set(m.of, { run: null });
      else if (m.on !== true && w) { end(w); wants.delete(m.of); }
      set();
    },
  };
}
