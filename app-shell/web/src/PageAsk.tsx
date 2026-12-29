import { useEffect, useRef, type JSX } from 'react';
import { Face } from './AskTalk.js';
import { nameOf } from './madeby.js';
import { useFalls } from './falls.js';
import { backCloses } from './opener.js';
import { STANDS_MS } from './PhoneAsk.js';

/*
 * What a work proposed with tiffin.ask() (src/play/bridge.client.js, pageask.ts), on the sheet a work's other asks stand on
 * (PhoneAsk.tsx): the face of the AI it goes to, the exact words, and Send. The work cannot send by itself: Send posts the words
 * as the person, to the AI shown and no other. A press beside the sheet, Escape or the system's back sends nothing. Where a
 * step is missing (signing in, an AI), that step is in the place of Send; an AI that is gone is said, and another is sent to
 * only once the person has pressed it.
 */
export type PageAskStatus = 'signed-out' | 'loading' | 'no-ai' | 'ready';
export interface PageAskProps {
  words: string; /** The work's own name for what was pressed, for whoever hears the screen. */ label?: string | undefined;
  status: PageAskStatus; /** The AI it goes to, by the name it connected with. */ ai: string | null; /** That one is not connected any more. */ gone: boolean; /** Their other AIs. */ others: readonly string[];
  sending: boolean; /** Why it did not go through, in one line. */ error?: string | null | undefined;
  onSend: () => void; onCancel: () => void; onConnect: () => void; onSignIn: () => void; onTo: (name: string) => void;
}
/** Whether what is on the sheet has stood long enough for a press on it to be meant for it. */
export const standing = (since: number, now: number): boolean => now - since >= STANDS_MS;

export function PageAsk({ words, label, status, ai, gone, others, sending, error, onSend, onCancel, onConnect, onSignIn, onTo }: PageAskProps): JSX.Element {
  const sheet = useRef<HTMLDivElement>(null), cancel = useRef(onCancel); cancel.current = onCancel;
  // It stands anew when what its button does is another thing, or another's.
  const is = `${status} ${ai} ${gone}`, stood = useRef({ is: '', since: 0 }); if (stood.current.is !== is) stood.current = { is, since: performance.now() };
  const press = (f: () => void) => (): void => { if (standing(stood.current.since, performance.now())) f(); };
  useFalls(sheet);
  useEffect(() => { const was = document.activeElement; sheet.current?.focus({ preventScroll: true }); return () => { if (was instanceof HTMLElement) was.focus({ preventScroll: true }); }; }, []);
  useEffect(() => backCloses(() => cancel.current()), []);
  const busy = useRef(sending); busy.current = sending;
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !e.isComposing) { e.stopImmediatePropagation(); e.preventDefault(); if (!busy.current) cancel.current(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
  const said = gone && ai ? `${nameOf(ai)} is not connected` : error, step = status === 'signed-out' ? { name: 'Sign in', go: onSignIn } : status === 'no-ai' || (gone && !others.length) ? { name: 'Connect', go: onConnect } : null;
  return <><button className="tap pf-veil" type="button" aria-label="Cancel" disabled={sending} onClick={press(onCancel)} />
    <div className="pf-sheet page-ask" role="dialog" aria-modal="true" aria-label={`${ai ? `Send to ${nameOf(ai)}` : 'Send to your AI'}${label ? `: ${label}` : ''}`} data-gone={gone ? '' : undefined} ref={sheet} tabIndex={-1}>
      <i className="page-ask-to">{ai && <Face key={ai} app={ai} />}</i>
      <p className="page-ask-words" dir="auto" data-long={[...words].length > 100 ? '' : undefined}>{words}</p>
      {said && <p className="page-ask-said" role="alert">{said}</p>}
      {step ? <button className="tap pf-yes" type="button" onClick={press(step.go)}>{step.name}</button>
        : gone ? <div className="page-ask-others">{others.map((n) => <button key={n} className="tap" type="button" disabled={sending} onClick={press(() => onTo(n))}><Face app={n} /><span>{nameOf(n)}</span></button>)}</div>
        : <button className="tap pf-yes" type="button" disabled={status !== 'ready' || sending} aria-busy={sending || undefined} onClick={press(onSend)}>Send</button>}
    </div></>;
}
