import { FEELS, patternOf, type Feel } from './feeling.js';

/* Plays the feels of feeling.ts: the vibration API where there is one, else iPhone's switch tick, one a beat. */

let label: HTMLLabelElement | null = null;
/** iPhone's one touch: the tick of a hidden switch flipped through its label. */
const tick = (): void => {
  if (!label) {
    label = document.createElement('label'); label.ariaHidden = 'true'; label.style.display = 'none';
    const s = document.createElement('input'); s.type = 'checkbox'; s.setAttribute('switch', ''); s.tabIndex = -1;
    label.append(s); document.body.append(label);
  }
  label.click();
};

let timers: number[] = [];
/** Plays a feel, stopping any still under way. Nothing where the person asked for less motion. */
export function feel(name: keyof typeof FEELS): void {
  const f: Feel = FEELS[name];
  timers.forEach((t) => clearTimeout(t)); timers = [];
  if (name !== 'tick' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (typeof navigator.vibrate === 'function') { navigator.vibrate(patternOf(f)); return; }
  timers = f.at.map((t) => (t === 0 ? (tick(), 0) : window.setTimeout(tick, t)));
}
