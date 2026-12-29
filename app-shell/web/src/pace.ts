/*
 * How fast the app answers a hand, as the device it is on sees it: times alone, never which work, who, or where on the screen. On a twin
 * they are sent to it (src/beat/pace.ts); tools/iphone/speed.mjs plants this same file in a build that has none, so both are read one way.
 */

/** One thing done: how late the app heard it, how long until the screen first showed something of it, and how its frames came after. */
export interface Move {
  /** What it was (KINDS). */ m: string;
  /** From the finger to the app hearing of it, ms: something else had the thread. */ d: number;
  /** From the finger to the next frame on the screen, ms. */ p: number;
  /** The longest the screen stood still in the time after, ms. */ g: number;
  /** All the time over 50 ms that a frame was waited for, ms. */ s: number;
  /** How many frames came, and in how long, ms. */ f: number; w: number;
  /** How many works were loaded. */ n: number;
}

/** What a press is, by the first of these it is on. */
const KINDS: readonly (readonly [string, string])[] = [
  ['box', '.tabs button'], ['back', '.focus-exit, .view-back, .beside-back, .about-back, .tk-back, .index-back, .kind-back, .maker-close, .tree-back, .curtain-back'],
  ['play', '.lead-play, .view-play, .beside-play, .pile-play, .about-play'], ['details', '.focus-more, .view-more, .work-more'], ['talk', '.focus-say, .door, .view-say'],
  ['hand', '.focus-hand'], ['pause', '.focus-pause, .pause'], ['sound', '.sound, .focus-sound, .card-sound'], ['open', '.card'],
];
/** Another press, a turn from one work to the next, a list scrolled, the app opened; and the app gone while it was looked at, or while it was not. */
export const REST = ['press', 'turn', 'scroll', 'up', 'killed', 'let go'] as const;
export const kindOf = (e: { closest(q: string): unknown } | null): string => KINDS.find(([, q]) => e?.closest(q))?.[0] ?? 'press';

/** How long the frames after a press are counted: the longest way the app has, and a little. */
export const AFTER_MS = 700;
/** A frame waited for longer than this is one a person sees. */
export const LONG_MS = 50;
/** What the frames of a while were like, by when each came. */
export function framesOf(at: readonly number[]): Pick<Move, 'g' | 's' | 'f' | 'w'> {
  let g = 0, s = 0;
  for (let i = 1; i < at.length; i++) { const gap = at[i]! - at[i - 1]!; g = Math.max(g, gap); s += Math.max(0, gap - LONG_MS); }
  return { g: Math.round(g), s: Math.round(s), f: Math.max(0, at.length - 1), w: at.length ? Math.round(at.at(-1)! - at[0]!) : 0 };
}

/** Hears each move until it is stopped. */
export function paces(say: (m: Move) => void): () => void {
  const off: (() => void)[] = [], on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void): void => { const o = { capture: true, passive: true }; addEventListener(k, f, o); off.push(() => removeEventListener(k, f, o)); };
  let run = 0;
  /** Counts from `t0`; the first frame is known on the screen once the task after it runs. */
  const watch = (m: string, t0: number, d: number, ends: (now: number) => boolean): void => {
    const mine = ++run, at = [performance.now()]; let p = 0;
    const done = (): void => { if (p) say({ m, d: Math.round(d), p: Math.round(p), ...framesOf(at), n: document.querySelectorAll('iframe').length }); };
    const frame = (): void => {
      const now = performance.now(); at.push(now);
      if (!p) { const c = new MessageChannel(); c.port1.onmessage = () => { p = performance.now() - t0; }; c.port2.postMessage(0); }
      // The next one begins where this one is still counted: this one is told as far as it came.
      if (mine !== run || document.hidden || ends(now)) { setTimeout(done); return; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };
  let down: { x: number; y: number; d: number; t: number; e: EventTarget | null } | null = null, scrolled = 0, scrolls = false;
  // What a press moves by itself is the press's own: a scroll of the app's is no new move while one is counted.
  let pressed = -Infinity;
  const for700 = (t0: number) => (now: number): boolean => now - t0 > AFTER_MS;
  on('pointerdown', (e) => { if (e.isPrimary) down = { x: e.clientX, y: e.clientY, d: performance.now() - e.timeStamp, t: e.timeStamp, e: e.target }; });
  on('pointerup', (e) => {
    const was = down; down = null; if (!was || !e.isPrimary || !(was.e instanceof Element)) return;
    pressed = e.timeStamp; const d = Math.max(was.d, performance.now() - e.timeStamp), far = Math.hypot(e.clientX - was.x, e.clientY - was.y) > 24;
    if (!far) watch(kindOf(was.e), e.timeStamp, d, for700(e.timeStamp)); else if (was.e.closest('.leaves')) watch('turn', e.timeStamp, d, for700(e.timeStamp));
  });
  on('pointercancel', () => { down = null; });
  on('scroll', () => {
    const now = performance.now(); scrolled = now; if (scrolls || now - pressed < AFTER_MS) return;
    scrolls = true; watch('scroll', now, 0, (t) => { if (t - scrolled < 150 && t - now < 4000) return false; scrolls = false; return true; });
  });
  return () => { run++; for (const f of off) f(); };
}

const UP = 'tiffin.up', MOST = 24;
/** A twin's own address: production is asked nothing and told nothing. */
export const tells = (host: string): boolean => /^(?:staging|hermes)\./.test(host) || host === 'localhost';
/** Which build this is, by the name of its file; what the phone's browser is, and its screen. */
const build = (): string => /([\w-]+)\.js/.exec(document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src ?? '')?.[1] ?? '';
const device = (): string => `${/iPhone|iPad|Android|Macintosh|Windows/.exec(navigator.userAgent)?.[0] ?? 'other'}${navigator.maxTouchPoints > 1 ? '' : ' mouse'} ${/Version\/([\d.]+)/.exec(navigator.userAgent)?.[1] ?? ''} ${screen.width}x${screen.height}@${devicePixelRatio}${matchMedia('(display-mode: standalone)').matches ? ' home' : ''}`;

/** On a twin: what was timed goes to it as the app is left, or once there are enough. */
export function tellsPace(): void {
  if (!tells(location.hostname)) return;
  let kept: Move[] = [];
  const send = (): void => { const moves = kept.splice(0); if (moves.length) void fetch('/api/pace', { method: 'POST', keepalive: true, credentials: 'omit', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: JSON.stringify({ build: build(), device: device(), moves }) }).catch(() => undefined); };
  const say = (m: Move): void => { kept.push(m); if (kept.length >= MOST) send(); }, none = { d: 0, g: 0, s: 0, f: 0, w: 0, n: 0 };
  // Left without a word: the browser took the app's process away, before their eyes or behind another app.
  const mark = (v: string | null): void => { try { if (v) sessionStorage.setItem(UP, v); else sessionStorage.removeItem(UP); } catch { /* it keeps nothing */ } };
  let was: string | null = null; try { was = sessionStorage.getItem(UP); } catch { /* it keeps nothing */ }
  if (was) say({ m: was === 'seen' ? 'killed' : 'let go', p: 0, ...none });
  const seen = (): void => { mark(document.hidden ? 'away' : 'seen'); if (document.hidden) send(); };
  seen(); document.addEventListener('visibilitychange', seen);
  addEventListener('pagehide', () => { mark(null); send(); }); addEventListener('pageshow', seen);
  const up = setInterval(() => { const o = document.getElementById('opening'); if (o && !o.classList.contains('gone')) return; clearInterval(up); say({ m: 'up', p: Math.round(performance.now()), ...none }); }, 50);
  paces(say);
}
