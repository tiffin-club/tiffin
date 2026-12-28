/*
 * What of the phone a page may have held on for it. A page plays in a frame with no origin of its own (src/play/serve.ts), and
 * a browser gives such a frame none of this, so the app holds it: for the one page played in Focus, while nothing covers it and
 * the app is in sight. Covered, paused or put away, it is turned off, and on again after; the next page, or the same page
 * loaded again, starts with nothing. The page asks with the browser's own names (src/play/bridge.client.js, Devices).
 * Where the person is, the camera and the microphone (senses.ts) a page has only once they said yes to that page (consent.ts);
 * while it has them, the app shows so.
 * What is done once, sharing and copying, is done in the person's tap or not at all: a tap in the page's frame is the app's too.
 * The motion sensors are heard and not held, and have their own relay (sensors.ts).
 */
import { buzzer } from './buzz.js';
import { answers, type Answers, type Asked, type Who } from './consent.js';
import { pageHears } from './sound/session.js';
import type { Senses, Stream } from './heard.js';
import { copiedOf, sharedOf, type Shared } from './share.js';

type Heard = { addEventListener(type: string, f: () => void): void; removeEventListener(type: string, f: () => void): void };
type Lock = Heard & { release(): Promise<void> };
type Fix = { timestamp: number; coords: { latitude: number; longitude: number; accuracy: number } & Record<'altitude' | 'altitudeAccuracy' | 'heading' | 'speed', number | null> };
export interface Phone {
  document: Heard & { hidden: boolean };
  navigator: {
    wakeLock?: { request(type: 'screen'): Promise<Lock> };
    userActivation?: { isActive: boolean };
    share?(what: Shared): Promise<void>;
    canShare?(what: Shared): boolean;
    mediaDevices?: { getUserMedia(what: object): Promise<Stream> };
    clipboard?: { writeText(text: string): Promise<void> };
    vibrate?(pattern: number[]): boolean;
    geolocation?: { watchPosition(yes: (p: Fix) => void, no: (e: { code: number }) => void, how: { enableHighAccuracy: boolean; maximumAge: number }): number; clearWatch(id: number): void };
  };
  performance: { now(): number };
  /** How a stream is seen and heard (senses.ts). */
  senses: Senses;
  localStorage: Pick<Storage, 'getItem' | 'setItem'>;
  matchMedia(query: string): { matches: boolean };
  /** What the phone itself has said to tiffin of this, where the browser tells (consent.ts `phoneSays`). */
  says?(of: Asked): string | undefined;
}

/** Turns one thing on and gives the way to turn it off. `lost`: the phone let it go by itself; `give`: what it tells the page, done once
 * the page says it took it. `how`: what the page asked for. It throws where the phone would not. */
type Turn = (phone: Phone, lost: () => void, give: (m: object, hand?: unknown[]) => Promise<void>, how: Said) => Promise<() => void>;
/** Where the person is, as they move. Roughly: two decimals, about a kilometre, told again only as that changes, and nothing else of the fix. */
const where = (exact: boolean): Turn => async ({ navigator }, lost, give) => {
  const { geolocation } = navigator;
  if (!geolocation) throw new Error('no geolocation');
  let was = '';
  const id = geolocation.watchPosition(({ coords: c, timestamp }) => {
    if (exact) { void give({ fix: { timestamp, coords: { latitude: c.latitude, longitude: c.longitude, accuracy: c.accuracy, altitude: c.altitude, altitudeAccuracy: c.altitudeAccuracy, heading: c.heading, speed: c.speed } } }); return; }
    const latitude = Number(c.latitude.toFixed(2)), longitude = Number(c.longitude.toFixed(2)), at = `${latitude},${longitude}`;
    if (at === was) return;
    was = at; void give({ fix: { timestamp, coords: { latitude, longitude, accuracy: Math.max(1000, Math.ceil(c.accuracy / 1000) * 1000), altitude: null, altitudeAccuracy: null, heading: null, speed: null } } });
  }, (e) => { if (e.code === 1) lost(); else void give({ error: e.code }); }, { enableHighAccuracy: exact, maximumAge: exact ? 0 : 600_000 });
  return () => geolocation.clearWatch(id);
};
/** Opens what the phone sees or hears with, and gives the way to shut it; the phone may end it by itself. Where `use` throws, it is shut again. */
async function opened({ navigator }: Phone, what: object, lost: () => void, use: (stream: Stream) => () => void): Promise<() => void> {
  if (!navigator.mediaDevices) throw new Error('no media devices');
  const stream = await navigator.mediaDevices.getUserMedia(what), all = stream.getTracks();
  const stop = (): void => all.forEach((t) => { t.removeEventListener('ended', lost); t.stop(); });
  all.forEach((t) => t.addEventListener('ended', lost));
  try { const done = use(stream); return () => { stop(); done(); }; } catch (no) { stop(); throw no; }
}
const TURNS = {
  camera: (phone, lost, give, how) => opened(phone, { audio: false, video: { facingMode: how.facing === 'environment' ? 'environment' : 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } } }, lost, (stream) => {
    const eye = phone.senses.eyeOf(stream);
    let shut = false;
    // One picture is on its way at a time: a page slower than the camera misses some, and none pile up.
    void (async () => { for (;;) { const frame = await eye.next().catch(() => null); if (shut) { frame?.close(); return; } if (!frame) { lost(); return; } await give({ frame }, [frame]); } })();
    return () => { shut = true; eye.close(); };
  }),
  mic: async (phone, lost, give) => {
    const e = phone.senses.ear();
    pageHears(true);
    const close = (): void => { e.close(); pageHears(false); };
    try {
      return await opened(phone, { video: false, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }, lost, (stream) => { e.open(stream, (heard) => void give({ heard })); return close; });
    } catch (no) { close(); throw no; }
  },
  awake: async ({ navigator }, lost) => {
    if (!navigator.wakeLock) throw new Error('no wake lock');
    const lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', lost);
    return () => { lock.removeEventListener('release', lost); void lock.release().catch(() => undefined); };
  },
  near: where(false),
  exact: where(true),
} satisfies Record<string, Turn>;
/** What the person is asked for first. */
const ASKED: readonly string[] = ['near', 'exact', 'camera', 'mic'] satisfies Asked[];
const asked = (of: string): of is Asked => ASKED.includes(of);
/** How long after a question was closed on neither answer the page's next ask is the same one. */
const PASSED_MS = 1000;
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

type Said = { doc?: unknown; of?: unknown; on?: unknown; n?: unknown; title?: unknown; text?: unknown; url?: unknown; files?: unknown; pattern?: unknown; facing?: unknown; got?: unknown };

/** What the app draws of it: what the page asks the person for, and what of that it has now. */
export type Shown = { ask: Asked | null; on: readonly Asked[]; /** What it asked for and has not. */ no?: readonly Asked[] };
export const NOTHING: Shown = { ask: null, on: [] };

export interface PhoneRelay {
  /** The page played in Focus, or none. What the page before it wanted is off and forgotten. */
  play(page: string | null): void;
  /** Something is over the page, or the pause menu holds it. */
  hold(on: boolean): void;
  /** The page is loaded again from its start. */
  anew(): void;
  /** What the page on stage said (the bridge's 'device'). */
  heard(m: Said): void;
  /** The person's answer to what they were shown: what it turns on is asked of the phone in this same tap. Nothing where the page asks for another thing by then. */
  answer(of: Asked, yes: boolean): void;
  /** Closed on neither answer: a no to this ask, and none to the next one made by a press. */
  pass(of: Asked): void;
  /** The person takes it back. */
  stop(of: Asked): void;
  /** They would answer again. */
  again(of: Asked): void;
  /** What was let was changed somewhere else (Settings): what is no longer is off at once. */
  recheck(): void;
}

/** The phone's devices for one stage. `post` reaches the page on it; `at` is the address that opens it and what its frame plays; `show` hears what the app is to draw. */
export function phoneRelay(phone: Phone, post: (m: object, hand?: unknown[]) => void, at: () => { link: string; who: Who }, show: (s: Shown) => void = () => undefined,
  may: Answers = answers(() => phone.localStorage)): PhoneRelay {
  let page: string | null = null, held = false, doc: unknown = null;
  /** What the page wants; its run is what is on for it now, or on its way. A run that has ended turns itself off however late it comes. */
  type Run = { ended: boolean; off?: () => void; /** The page took what it was given. */ got?: () => void };
  type Want = { run: Run | null; how: Said };
  const wants = new Map<Of, Want>();
  const end = (w: Want): void => { const run = w.run; w.run = null; if (run) { run.ended = true; run.off?.(); } };
  const buzz = buzzer((p) => phone.navigator.vibrate?.(p), () => phone.performance.now());
  const sees = (): boolean => page !== null && !held && !phone.document.hidden;
  /** What it asked for and has not; what was closed on neither answer, and when. */
  const none = new Set<Asked>(), passed = new Map<Asked, number>();
  let ask: Asked | null = null, wished: Asked | null = null, shown = JSON.stringify(NOTHING);
  const draw = (): void => {
    const s: Shown = { ask, on: [...wants].flatMap(([of, w]) => (w.run && asked(of) ? [of] : [])), ...(none.size ? { no: [...none] } : {}) }, now = JSON.stringify(s);
    if (now !== shown) { shown = now; show(s); }
  };
  const refuse = (of: Of): void => { const w = wants.get(of); if (w) end(w); wants.delete(of); if (asked(of)) none.add(of); post({ tiffin: 'device', of, off: true }); };
  const set = (): void => {
    const live = sees();
    if (!live) buzz.stop();
    ask = null;
    for (const [of, w] of wants) {
      if (!live) { end(w); continue; }
      if (w.run) continue;
      if (asked(of)) {
        const yes = may.said(at().who, of);
        // Where the phone itself keeps it from tiffin there is only the way back to tell of, and that to a press alone.
        const shut = phone.says?.(of) === 'denied';
        if (yes === false || (!(yes && !shut) && !pressed(of)) || (shut && !active())) { refuse(of); continue; }
        if (!yes || shut) { ask ??= of; continue; }
        none.delete(of);
      }
      const run: Run = w.run = { ended: false };
      const lost = (): void => {
        if (run.ended) return;
        // Put away, the browser may let go before it says it is hidden: that is a pause, and it comes back after.
        end(w);
        if (!phone.document.hidden) refuse(of);
        draw();
      };
      if (asked(of)) post({ tiffin: 'device', of, on: true });
      void TURNS[of](phone, lost, (m, hand) => new Promise((done) => { if (run.ended) return; run.got = done; post({ tiffin: 'device', of, ...m }, hand); }), w.how).then((off) => { if (run.ended) off(); else run.off = off; }, lost);
    }
    if (live && wished) ask ??= wished;
    draw();
  };
  /** Closed on neither answer, it is asked again only as the person presses for it, and not in that same press. */
  const pressed = (of: Asked): boolean => { const at = passed.get(of); return at === undefined || (phone.performance.now() - at > PASSED_MS && active()); };
  const active = (): boolean => phone.navigator.userActivation?.isActive !== false;
  const once = (of: keyof typeof ACTS, m: Said): void => {
    const from = doc, was = page;
    const tell = (said: object): void => { if (doc === from && page === was) post({ tiffin: 'device', n: m.n, ...said }); };
    const tapped = sees() && phone.navigator.userActivation?.isActive !== false;
    // Begun in this same breath: a tap is spent by waiting.
    void (tapped ? ACTS[of](phone, m, at().link) : Promise.reject(new Error('no tap')))
      .then(() => tell({ ok: true }), (e: { name?: string }) => tell({ ok: false, error: NAMES.includes(e?.name ?? '') ? e.name : 'NotAllowedError' }));
  };
  const forget = (): void => { wants.forEach(end); wants.clear(); buzz.stop(); doc = null; ask = wished = null; none.clear(); passed.clear(); draw(); };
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
      if (m.got === true) { w?.run?.got?.(); return; }
      if (m.on === true && w && w.how.facing !== m.facing) { end(w); w.how = m; }
      else if (m.on === true && !w) wants.set(m.of, { run: null, how: m });
      else if (m.on !== true && w) { end(w); wants.delete(m.of); }
      set();
    },
    answer(of, yes) { if (ask === of) { wished = null; passed.delete(of); if (yes) none.delete(of); else none.add(of); may.say(at().who, of, yes); set(); } },
    pass(of) { if (ask !== of) return; wished = null; passed.set(of, phone.performance.now()); if (wants.has(of)) refuse(of); set(); },
    stop(of) { may.say(at().who, of, false); if (wants.has(of)) refuse(of); none.add(of); set(); },
    again(of) { wished = of; set(); },
    recheck() { for (const [of, w] of [...wants]) if (asked(of) && w.run && !may.said(at().who, of)) refuse(of); set(); },
  };
}
