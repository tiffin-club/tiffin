/*
 * The line at the foot of a work is one body. At rest it is the bar that says how things stand (AskLine.tsx AskBar), written in it is a
 * field: two elements, and each begins where the other was. Its right end travels, and where the keys came up it goes down with them;
 * what was said goes from the arrow to the mark of the AI it was said to. Transforms alone (styles.css, "One body"), and none of it for
 * a person who asks for less motion.
 */
export interface Place { left: number; right: number; bottom: number }
/** How far off one stands from the other, where they do not begin in one place (a wide screen has the field in its middle), how far its end lies past the end of that, and how much lower it is: null where nothing moves. */
export function passes(from: Place | null, to: Place): { dx: number; d: number; dy: number } | null {
  if (!from || to.right <= to.left || from.right <= from.left) return null;
  const off = from.left - to.left, dx = Math.abs(off) > 48 ? off : 0, d = from.right - to.right - dx, dy = from.bottom - to.bottom;
  // Out from under itself it would show a gap.
  return d > to.right - to.left || (Math.abs(d) < 2 && Math.abs(dy) < 2 && !dx) ? null : { dx, d, dy };
}

let was: Place | null = null, sent = false;
const placeOf = (el: Element | null): Place | null => { const r = el?.getBoundingClientRect(); return r ? { left: r.left, right: r.right, bottom: r.bottom } : null; };
/** There at once, as what stood in its place goes: nothing fades in where a thing already was. */
export function stays(els: Iterable<HTMLElement>): void { for (const el of [...els]) { el.style.transition = 'none'; void el.offsetWidth; el.style.transition = ''; } }
/** Before the other takes its place: where this one stands, and whether its words went. */
export function leaves(el: Element | null, went = false): void { was = placeOf(el); sent = went; }
/** In its place now, before it is seen. True where it goes on from the other. */
export function takesPlace(el: HTMLElement | null): boolean {
  const from = was, went = sent; was = null; sent = false;
  const by = el && !matchMedia('(prefers-reduced-motion: reduce)').matches ? passes(from, placeOf(el)!) : null;
  if (!el || !by) return false;
  el.style.setProperty('--dx', by.dx + 'px'); el.style.setProperty('--d', by.d + 'px'); el.style.setProperty('--dy', by.dy + 'px'); el.style.setProperty('--arrow', el.offsetWidth + by.d - 42 + 'px');
  // Words kept until they are in have gone to nobody yet, and the bar has nothing to say of them.
  el.dataset.from = went && el.dataset.is !== 'idle' ? 'sent' : '';
  void Promise.allSettled(el.getAnimations({ subtree: true }).map((a) => a.finished)).then(() => { delete el.dataset.from; });
  return true;
}
