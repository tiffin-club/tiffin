import { useEffect, useRef, useState, type JSX } from 'react';
import { Leaves } from './Leaves.js';
import { CHOICES, WAYS, turningOf, type Turning, type Way } from './turning.js';

/** Each turn's name, shown on its choice (owner 12-13: the name, never a sentence about it). */
const NAMES: Record<Turning, [string, string]> = { push: ['Push', '밀기'], paper: ['Paper', '종이'], cube: ['Cube', '큐브'], fade: ['Fade', '페이드'] };
export const turnName = (t: Turning, ko: boolean): string => NAMES[turningOf(t)][ko ? 1 : 0];
/** Each way's name. */
const WAY_NAMES: Record<Way, [string, string]> = { across: ['Across', '양옆'], down: ['Up and down', '위아래'] };
export const wayName = (w: Way, ko: boolean): string => WAY_NAMES[w][ko ? 1 : 0];

/** The word for the row and its page, in the talk's language. */
export const turnWord = (ko: boolean): string => (ko ? '넘김' : 'Page turn');

/**
 * The turn's own page in the settings (owner 12-13: the six tiles moving in the middle of the profile were too much;
 * 2026-12-20: paper, push and fade, and the way, across or up and down). The names to pick from, and two sample cards the
 * finger turns with the turn and the way picked, by the Lounge's own turn (Leaves.tsx); a pick plays it once.
 */
export function TurnPicker({ on, ko, onPick, way = 'across', onWay }: { on: Turning; ko: boolean; onPick: (t: Turning) => void; way?: Way; onWay?: (w: Way) => void }): JSX.Element {
  const chosen = turningOf(on);
  return <>
    <div className="pf-seg turn-names" role="radiogroup" aria-label={turnWord(ko)}>
      {CHOICES.map((t) => <button key={t} className="tap" type="button" role="radio" aria-checked={chosen === t} data-turn={t} onClick={() => onPick(t)}>{turnName(t, ko)}</button>)}
    </div>
    {onWay && <div className="pf-seg turn-ways" role="radiogroup" aria-label={ko ? '방향' : 'Way'}>
      {WAYS.map((w) => <button key={w} className="tap" type="button" role="radio" aria-checked={way === w} data-way={w} onClick={() => onWay(w)}>{wayName(w, ko)}</button>)}
    </div>}
    <TurnSample kind={chosen} way={way} />
  </>;
}

/** Two cards turned by the finger with one turn, the way chosen; a new pick plays it once, so the choice is seen. */
export function TurnSample({ kind, way = 'across' }: { kind: Turning; way?: Way }): JSX.Element {
  const [play, setPlay] = useState(0);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } setPlay((n) => n + 1); }, [kind, way]);
  const leaves = [0, 1].map((i) => ({ id: `sample-${i}`, look: {}, node: <div className="turn-card" data-i={i} /> }));
  return <div className="turn-sample" data-turn={kind} data-way={way}>
    <Leaves leaves={leaves} turn={kind} way={way} play={play} />
  </div>;
}
