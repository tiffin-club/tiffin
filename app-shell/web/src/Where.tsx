import { useEffect, useRef, useState, type CSSProperties, type JSX, type Ref } from 'react';
import { ARM_MS, armed, reads, RING, ringOf, type Does, type Stand } from './stands.js';

/** The minutes go by themselves: drawn again as each is over. */
export function useMinutes(at: number | undefined): void {
  const [, again] = useState(0), left = at === undefined ? 0 : at - Date.now();
  useEffect(() => { if (left <= 0) return; const t = window.setTimeout(() => again((n) => n + 1), Math.min(left, left % 60_000) + 40); return () => clearTimeout(t); });
}
export function Ring({ stand }: { stand: Stand }): JSX.Element {
  const { q, dl } = ringOf(stand), at = stand.st === 'goes' ? stand.at : undefined, from = useRef({ at, dl });
  // It fills by itself from where it stood when it was drawn first: set again each minute it would run ahead of itself.
  if (from.current.at !== at) from.current = { at, dl };
  return <svg className="rg" data-st={stand.st} data-still={stand.st === 'goes' && at === undefined ? '' : undefined} viewBox="0 0 24 24" aria-hidden="true" style={{ '--q': q.toFixed(4), '--dl': `${from.current.dl}ms` } as CSSProperties} dangerouslySetInnerHTML={{ __html: RING }} />;
}
/** Where a work of theirs stands to the Lounge, and the one place it is changed (stands.ts). */
export function Where({ stand, onDo, className = '', box }: { stand: Stand; onDo: (does: Does) => void; className?: string; box?: Ref<HTMLButtonElement> }): JSX.Element {
  const [arm, setArm] = useState<number | null>(null), r = reads(stand);
  useMinutes(stand.st === 'goes' ? stand.at : undefined);
  useEffect(() => { setArm(null); }, [stand.st]);
  useEffect(() => { if (arm === null) return; const t = window.setTimeout(() => setArm(null), ARM_MS); return () => clearTimeout(t); }, [arm]);
  const press = (): void => { const does = armed(stand, arm === null ? null : performance.now() - arm); if (does === 'arm') { if (arm === null) setArm(performance.now()); return; } setArm(null); onDo(does); };
  return <button ref={box} className={`whr ${className}`} type="button" data-st={stand.st} data-arm={arm === null ? undefined : ''} data-one="" aria-label={arm === null ? r.label : r.alt} onClick={press}>
    <Ring stand={stand} /><span className="ww"><span><b>{r.says}</b>{r.more && <em>{r.more}</em>}</span><span aria-hidden="true">{r.alt}</span></span></button>;
}
