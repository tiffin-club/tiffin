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
