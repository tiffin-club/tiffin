import { useEffect, useLayoutEffect, useRef, useState, type JSX } from 'react';
import { Back, GoogleG, Up } from './icons.js';

export type CurtainState = 'closed' | 'peek' | 'open';

/** A choice the agent offers: a step to go to, an address to open, or folding the curtain. */
export interface Choice { label: string; kind: 'solid' | 'quiet'; icon?: 'google'; go?: string; href?: string; fold?: boolean }
/** One step of the talk: what the agent says on reaching it, and what can be answered. */
export interface Step { lines: string[]; choices?: Choice[]; body?: JSX.Element; ask?: string; foldAfter?: number }
/** The talk so far: each step reached, with the answer given to it. A step of free talk carries its own lines. */
export interface Turn { step: string; answer?: string; lines?: string[]; waiting?: boolean }
export const linesOf = (t: Turn, steps: Record<string, Step>): string[] => t.lines ?? steps[t.step]?.lines ?? [];

/**
 * The curtain, an umbrella: it drops and spreads at once, its canopy edge flattening as it opens (styles.css). It is
 * as tall as the talk in it, up to most of the screen; its own height is measured and handed up, so the scene below
 * is pushed to exactly its edge and moves on as the talk grows. A way back is always at its top left: one step of
 * the talk back, or, at the first step, the curtain folds.
 */
export function Curtain({ state, steps, turns, onState, onAnswer, onBack, onBottom }: {
  state: CurtainState; steps: Record<string, Step>; turns: Turn[];
  onState: (s: CurtainState) => void; onAnswer: (c: Choice | string) => void; onBack: () => void; onBottom: (px: number) => void;
}): JSX.Element {
  const body = useRef<HTMLDivElement>(null);
  const talk = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState('');
  const last = turns[turns.length - 1];
  const now = last ? steps[last.step] : undefined;

  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const read = (): void => onBottom(el.offsetHeight);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // The newest line and what it asks for are always in sight: whenever the talk grows, it follows to its end.
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = talk.current, content = inner.current;
    if (!el || !content) return;
    const end = (): void => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    const ro = new ResizeObserver(end);
    ro.observe(content);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (state !== 'open' || !now?.foldAfter) return;
    const t = setTimeout(() => onState('closed'), now.foldAfter);
    return () => clearTimeout(t);
  }, [state, last?.step, now?.foldAfter]);

  const send = (): void => { const t = draft.trim(); if (!t) return; setDraft(''); onAnswer(t); };

  return <div className="curtain" data-state={state} aria-hidden={state === 'closed'}>
    <div className="curtain-body" ref={body} role="dialog" aria-label="Your tiffin agent">
      <div className="col curtain-top">
        <button className="round tap" type="button" aria-label={turns.length > 1 ? 'Back' : 'Fold'} onClick={onBack}><Back /></button>
        <img src="/wordmark.png" alt="" width="42" height="18" />
        <span className="spacer" />
      </div>
      <div className="talk col" ref={talk}><div className="talk-in" ref={inner}>
        {/* Leaning in, it shows only the first words of where the talk stands. */}
        {state === 'peek' && last
          ? <Said lines={linesOf(last, steps).slice(0, 1)} />
          : turns.map((t, i) => <Said key={i + t.step} lines={linesOf(t, steps)} answer={t.answer} waiting={t.waiting} />)}
        {state !== 'peek' && now?.choices && !last?.answer && !last?.waiting && <div className="choices">
          {now.choices.map((c) => <button key={c.label} className={'btn tap ' + c.kind} type="button" onClick={() => onAnswer(c)}>{c.icon === 'google' && <GoogleG />}{c.label}</button>)}
        </div>}
        {state !== 'peek' && !last?.answer && now?.body}
      </div></div>
      {state === 'open' && now?.ask && !last?.answer && <form className="col" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <div className="ask">
          <input type="text" enterKeyHint="send" aria-label={now.ask} placeholder={now.ask} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button className="tap" type="submit" aria-label="Send" data-on={draft.trim() ? '' : undefined}><Up /></button>
        </div>
      </form>}
      <button className="grip" type="button" aria-label="Fold" tabIndex={state === 'open' ? 0 : -1} aria-hidden={state !== 'open'} onClick={() => onState('closed')}><i /></button>
    </div>
    <svg className="canopy" viewBox="0 0 390 28" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H390Q195 56 0 0Z" /></svg>
    {state === 'peek' && <button className="peek-hit" type="button" aria-label="Open" onClick={() => onState('open')} />}
  </div>;
}

function Said({ lines, answer, waiting }: { lines: string[]; answer?: string; waiting?: boolean }): JSX.Element {
  return <>
    {waiting && <p className="say typing" aria-label="Writing"><i /><i /><i /></p>}
    {lines.map((l, i) => <p key={i} className="say" style={{ margin: 0, animationDelay: `${i * 160}ms` }}>{l}</p>)}
    {answer && <p className="say me" style={{ margin: 0 }}>{answer}</p>}
  </>;
}
