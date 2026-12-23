import { keyStep } from './swipe.js';

/**
 * Nothing has the keyboard when the Lounge opens (review 12-23): a key that turns, which nothing has, then goes to the
 * Lounge's turn as if it had it, and the turn does with it what it does (Leaves.tsx). Keys only: a finger, a sweep or a
 * wheel stays with what it is on.
 */
export function stageKeys(): () => void {
  const on = (e: KeyboardEvent): void => {
    if (e.target !== document.body || e.defaultPrevented || !keyStep('y', e.key) || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    document.querySelector<HTMLElement>('.strip[data-pager] > .leaves')?.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, bubbles: true, cancelable: true }));
  };
  addEventListener('keydown', on);
  return () => removeEventListener('keydown', on);
}
