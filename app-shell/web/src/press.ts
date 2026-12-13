/**
 * A press shows the moment a finger lands (styles.css: what is pressed gives to .97). The :active state alone is late or missing on a
 * phone: Safari sets it only where the page listens for touches, and a browser may hold it back while it waits to see whether the touch
 * is a scroll. So the pressed thing is marked itself, on pointerdown, and unmarked when the finger lifts, leaves, or turns into a scroll.
 */
export const PRESSABLE = '.tap, .btn, .row, .tile, .out-link a, .pc-bar button';

/** The pressable thing a pointer went down on, if any (one that is disabled is not pressed). */
export function pressedBy(target: EventTarget | null): Element | null {
  const el = target instanceof Element ? target.closest(PRESSABLE) : null;
  return el && !(el as HTMLButtonElement).disabled ? el : null;
}

/** Marks what is pressed with data-press while the finger is on it. */
export function listenForPress(root: Document = document): void {
  let on: Element | null = null;
  const off = (): void => { on?.removeAttribute('data-press'); on = null; };
  root.addEventListener('pointerdown', (e) => { off(); on = pressedBy(e.target); on?.setAttribute('data-press', ''); }, { passive: true, capture: true });
  for (const t of ['pointerup', 'pointercancel', 'dragstart']) root.addEventListener(t, off, { passive: true, capture: true });
  root.addEventListener('pointerleave', (e) => { if (e.target === on) off(); }, { passive: true, capture: true });
}
