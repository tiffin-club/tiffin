import type { JSX } from 'react';
import { TURNS, type Turning } from './turning.js';

/** Each turn's name, said only to a screen reader: on the screen the tile plays the turn itself. */
const NAMES: Record<Turning, [string, string]> = {
  push: ['Push', '밀기'], cover: ['Cover', '덮기'], cube: ['Cube', '세로 회전'], paper: ['Paper', '종이 넘기기'], fade: ['Fade', '스며들기'], cut: ['Cut', '즉시'],
};

/** The word for the row, in the talk's language. */
export const turnWord = (ko: boolean): string => (ko ? '넘김' : 'Page turn');

/**
 * The six turns as small tiles, each playing its own turn over and over between two pages (styles.css `.turnings`):
 * the choice is seen, not read. A tap takes it at once.
 */
export function Turnings({ on, ko, onPick }: { on: Turning; ko: boolean; onPick: (t: Turning) => void }): JSX.Element {
  return <div className="turnings" role="radiogroup" aria-label={turnWord(ko)}>
    {TURNS.map((t) => <button key={t} className="tap" type="button" role="radio" aria-checked={on === t} aria-label={NAMES[t][ko ? 1 : 0]} data-turn={t}
      onClick={() => onPick(t)}><i /><i /></button>)}
  </div>;
}
