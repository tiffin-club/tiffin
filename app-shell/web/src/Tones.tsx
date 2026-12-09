import { useState, type JSX } from 'react';
import { TONES, TONE_KEY, TONE_NAMES, toneOf, type Tone } from './tone.js';

export const savedTone = (): Tone => toneOf(localStorage.getItem(TONE_KEY));

/** Saved on this device, and told to the browser's own bars (theme-color) from the tone's deepest colour. */
export function applyTone(t: Tone): void {
  const root = document.documentElement;
  root.dataset.tone = t;
  localStorage.setItem(TONE_KEY, t);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--deep').trim());
}

/**
 * The tones as four small rooms, each drawn in its own colours with a bubble of its talk. A tap changes the whole app
 * at once, so the choice is seen where the person stands, not read.
 */
export function Tones(): JSX.Element {
  const [on, setOn] = useState<Tone>(savedTone);
  return <div className="tones" role="radiogroup" aria-label="Tone">
    {TONES.map((t) => <button key={t} className="tap" type="button" role="radio" aria-checked={on === t} aria-label={TONE_NAMES[t]} data-tone={t}
      onClick={() => { applyTone(t); setOn(t); }}><i /><b /></button>)}
  </div>;
}
