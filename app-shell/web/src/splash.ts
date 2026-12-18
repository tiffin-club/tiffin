/*
 * The mark over the app while it opens (index.html #opening). It leaves on the first frame of the page on stage, or
 * once SPLASH_MS has gone by since the shell was drawn, whichever comes first (#487: tied only to the page's load, it
 * held a heavy workspace's app for five minutes, with no tap getting through). The page then stands on its own placeholder.
 */
export const SPLASH_MS = 2500;

/** Lifts the mark once: `now` on the page's first frame, or by itself after `ms`. `cancel` when the app goes. */
export function splash(lift: () => void, ms = SPLASH_MS): { now: () => void; cancel: () => void } {
  let done = false;
  const t = setTimeout(() => now(), ms);
  function now(): void { if (done) return; done = true; clearTimeout(t); lift(); }
  return { now, cancel: () => { done = true; clearTimeout(t); } };
}

/** A link to a page holds that page's front where the mark was (src/page/share.ts) until the page is in, up to this long. */
export const FRONT_MS = 8000;
