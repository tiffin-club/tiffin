import { SETTLE } from './keyboard.js';

/**
 * Runs `read` whenever the keys may have moved, and on every frame for a while after (SETTLE). A Home Screen app says the visible area is
 * smaller while its window is still tall, and its window shrinks after with nothing said of the visible area again: read at the first word
 * alone, what stands on the keys is left as far over them as they are high. Returns what ends it.
 */
export function withKeys(read: () => void): () => void {
  const vv = window.visualViewport; let raf = 0, until = 0;
  const frame = (): void => { read(); raf = performance.now() < until ? requestAnimationFrame(frame) : 0; };
  const moved = (): void => { until = performance.now() + SETTLE; if (!raf) { read(); raf = requestAnimationFrame(frame); } };
  const on: [EventTarget | null, string][] = [[vv, 'resize'], [vv, 'scroll'], [window, 'resize'], [document, 'focusin'], [document, 'focusout']];
  for (const [of, what] of on) of?.addEventListener(what, moved);
  return () => { cancelAnimationFrame(raf); for (const [of, what] of on) of?.removeEventListener(what, moved); };
}
