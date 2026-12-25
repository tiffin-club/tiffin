/**
 * Nothing has the keyboard when the Lounge opens (review 12-23): a key that scrolls, which nothing has, then scrolls the
 * Lounge as it would scroll a page. A finger or a wheel stays with what it is on.
 */
const STEPS: Record<string, number> = { ArrowDown: .3, ArrowUp: -.3, PageDown: .85, PageUp: -.85, ' ': .85, Home: -Infinity, End: Infinity };

export function stageKeys(): () => void {
  const on = (e: KeyboardEvent): void => {
    const el = document.querySelector<HTMLElement>('.strip'), by = STEPS[e.key];
    if (!el || by === undefined || e.target !== document.body || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    el.scrollTo({ top: Math.min(el.scrollHeight, Math.max(0, el.scrollTop + by * el.clientHeight)), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  addEventListener('keydown', on);
  return () => removeEventListener('keydown', on);
}
