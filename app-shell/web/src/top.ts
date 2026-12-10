/*
 * The browser's own bar (theme-color) takes the colour the page shows at its top, the same colour as the band under the
 * status bar (styles.css, .status-strip): the page's tone, the talk's card under a curtain, black under the player.
 * From Campsite tone.ts (owner 11-29..12-01): a bar left in the app's black over a light page reads as grey fog.
 * Typed without the DOM so the worker's tests can hold it; App.tsx repaints it whenever body's colour can change.
 */
type Doc<B> = { body: B; querySelector: (s: string) => { setAttribute: (n: string, v: string) => void } | null };

export function paintTop<B>(d: Doc<B>, colourOf: (body: B) => string): void {
  d.querySelector('meta[name="theme-color"]')?.setAttribute('content', colourOf(d.body));
}

/** Whether a page's colour (hex or rgb()) is light enough that white written over it would not read. */
export function isLight(c: string): boolean {
  const h = /^#([0-9a-f]{6})$/i.exec(c.trim());
  const m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(c.trim());
  const [r, g, b] = h ? [1, 3, 5].map((i) => parseInt(h[1]!.slice(i - 1, i + 1), 16)) : m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 150;
}

/**
 * Whether a curtain changes what the bar and html show behind the app. Only an open one does: a lean-in (peek) is a lip
 * over a page that is still playing, and swapping the bar's tint and html's colour under a moving page made it stall
 * (owner 12-09: the first lean-in froze the motion).
 */
export const tintsTop = (curtain: string): boolean => curtain === 'open';

/**
 * Whether a colour is solid enough to stand under the status bar. A page's colour that is transparent (rgba(…, 0), or
 * "transparent") painted html and body clear, and the phone's own home screen showed through behind the bar.
 */
export function isSolid(c: string): boolean {
  const t = c.trim().toLowerCase();
  if (!t || t === 'transparent') return false;
  const m = /^rgba\(\s*[\d.]+[\s,]+[\d.]+[\s,]+[\d.]+\s*[,/]\s*([\d.]+)(%?)\s*\)$/.exec(t);
  return !m || (Number(m[1]) / (m[2] ? 100 : 1)) >= 1;
}
