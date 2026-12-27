import { useEffect, useRef, type JSX } from 'react';
import { backCloses } from './opener.js';

/*
 * What a page proposed with tiffin.ask() (src/play/bridge.client.js, pageask.ts): the exact words it asks the person to send,
 * shown in a compact pill above the foot of the work. The page cannot send by itself: Send posts the words as the viewer, to
 * the viewer's own connected AI, and never to the page's maker's; Cancel (Escape, the system's back, or its button) sends
 * nothing. With nobody signed in, or no AI connected, Send stays off and the pill says what is needed instead.
 */
export type PageAskStatus = 'signed-out' | 'loading' | 'no-ai' | 'ready';

export function PageAsk({ words, label, ai, status, sending, error, onSend, onCancel, onConnect }: {
  words: string; /** The page's own name for what was pressed (a button's label), never instructions to the app. */ label?: string | undefined;
  /** The viewer's default connected AI, by the name it connected with; null while none is known. */ ai: string | null;
  status: PageAskStatus; sending: boolean; /** Why the last send did not go through, as one line. */ error?: string | null | undefined;
  onSend: () => void; onCancel: () => void; onConnect?: (() => void) | undefined;
}): JSX.Element {
  const sheet = useRef<HTMLDivElement>(null), cancel = useRef(onCancel); cancel.current = onCancel;
  useEffect(() => { const was = document.activeElement; sheet.current?.focus({ preventScroll: true }); return () => { if (was instanceof HTMLElement) was.focus({ preventScroll: true }); }; }, []);
  useEffect(() => backCloses(() => cancel.current()), []);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !e.isComposing) { e.stopImmediatePropagation(); e.preventDefault(); cancel.current(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
  const ready = status === 'ready', to = status === 'ready'
    ? `Goes to ${ai || 'your connected AI'} — your own AI, not the page's maker.`
    : status === 'no-ai' ? 'No AI connected yet. Connect your own AI to send this — nothing goes to the page\'s maker.'
    : status === 'signed-out' ? 'Sign in to send this to your own AI — nothing goes to the page\'s maker.'
    : 'Checking your connected AI…';
  return <div className="page-ask" role="dialog" aria-modal="false" aria-labelledby="page-ask-title" ref={sheet} tabIndex={-1}>
    <div className="page-ask-head">
      <b id="page-ask-title">Send this to your own AI?</b>
      {label && <span className="page-ask-label">{label}</span>}
    </div>
    <p className="page-ask-words">{words}</p>
    <p className="page-ask-to" role={error ? 'alert' : undefined}>{error || to}</p>
    <div className="page-ask-ways">
      <button className="page-ask-cancel tap" type="button" onClick={onCancel}>Cancel</button>
      {status === 'no-ai' && onConnect && <button className="page-ask-connect tap" type="button" onClick={onConnect}>Connect</button>}
      <button className="page-ask-send tap" type="button" disabled={!ready || sending} onClick={onSend}>{sending ? 'Sending…' : 'Send'}</button>
    </div>
  </div>;
}
