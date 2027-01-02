/*
 * The mark over the app while it opens (index.html #opening). It leaves on the first frame of the page on stage, or
 * once SPLASH_MS has gone by since the shell was drawn, whichever comes first (#487: tied only to the page's load, it
 * held a heavy workspace's app for five minutes, with no tap getting through). The page then stands on its own placeholder.
 */
export const SPLASH_MS = 2500;

/**
 * Lifts the mark once: `now` on the page's first frame, or by itself after `ms`. `cancel` when the app goes. `hold` keeps it
 * until what stands under it is known (the sign-in or the Lounge, opening/when.ts): what asked meanwhile is done then.
 */
export function splash(lift: () => void, ms = SPLASH_MS): { now: () => void; hold: (until: Promise<unknown>) => void; gone: () => boolean; /** Lifts it once `ready` is: that sets its own time, whatever the mark had left. */ after: (ready: Promise<void>) => void; cancel: () => void } {
  let done = false, held = 0, asked = false;
  const t = setTimeout(() => now(), ms);
  function now(): void { if (done) return; if (held) { asked = true; return; } done = true; clearTimeout(t); lift(); }
  const hold = (until: Promise<unknown>): void => { held++; const known = (): void => { held--; if (asked) now(); }; void until.then(known, known); };
  return { now, hold, gone: () => done, after: (ready) => { clearTimeout(t); void ready.then(now); }, cancel: () => { done = true; clearTimeout(t); } };
}

/** How long the mark waits for the first work's picture once the Lounge has answered. */
export const PICTURE_MS = 1500;
const image = (src: string): Promise<void> => { const i = new (globalThis as unknown as { Image: new () => { src: string; fetchPriority: string; decode: () => Promise<void> } }).Image(); i.fetchPriority = 'high'; i.src = src; return i.decode(); };
/**
 * The first work's picture is in (or it has none, it failed, or PICTURE_MS went by): the mark gives way to it, never to a card of
 * one flat colour (CONTENT_BOUNDARY.md: no empty frame while a page loads).
 */
export const pictured = (src: string | undefined, load: (src: string) => Promise<void> = image): Promise<void> =>
  src ? Promise.race([load(src).catch(() => undefined), new Promise<void>((r) => { setTimeout(r, PICTURE_MS); })]) : Promise.resolve();

/** A link to a page holds that page's front where the mark was (src/page/share.ts) until the page is in, up to this long. */
export const FRONT_MS = 8000;
