import type { JSX } from 'react';
import { firstWords } from './first.js';

/**
 * Mine with nothing of the person's own (spec 12-11, baseline 4): in the rail's place, a small stack of pages that fans
 * out once, one question, and one button that makes the first page now. The state is the stack, not a paragraph.
 */
export function First({ busy, onGo, ko = false }: { busy: boolean; onGo: () => void; ko?: boolean }): JSX.Element {
  const w = firstWords(ko);
  return <div className="first">
    <div className="first-stack" aria-hidden="true"><i /><i /><i /></div>
    <span className="first-ask">{w.ask}</span>
    <button className="btn tap solid" type="button" disabled={busy} aria-busy={busy} onClick={onGo}>{w.go}</button>
  </div>;
}
