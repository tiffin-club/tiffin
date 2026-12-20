/**
 * A page that sends itself away (location.href = …) cannot be held from inside its frame: sandboxed without
 * allow-same-origin, the browser fires no `navigate` for it, only pagehide (12-20, measured on staging). The bridge says
 * 'left' then, and the app puts the frame back on its own page. The address it went to is lost; a page leaves by a link or
 * window.open, which the app opens.
 */
const MAX = 3, WINDOW_MS = 60_000;

/** Whether page `id` is brought back now: at most three times a minute, so a page that leaves as it loads is not reloaded for ever. */
export function backAgain(log: Map<string, number[]>, id: string, now: number): boolean {
  const recent = (log.get(id) ?? []).filter((t) => now - t < WINDOW_MS);
  const ok = recent.length < MAX;
  if (ok) recent.push(now);
  log.set(id, recent);
  return ok;
}

/**
 * Whether a 'left' naming a page is that page's own: sent from its frame, or from a window that is none of the app's frames
 * now (the browser gives a frame a new window when it goes to another site, 12-20 measured). A neighbour's frame, still one
 * of them, cannot send another page away.
 */
export function leftFrom(source: unknown, own: { contentWindow: unknown } | undefined, all: ReadonlyArray<{ contentWindow: unknown }>): boolean {
  if (!own) return false;
  return own.contentWindow === source || !all.some((f) => f.contentWindow === source);
}
