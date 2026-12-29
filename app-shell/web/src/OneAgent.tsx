import { useEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { api, type Me } from './api.js';
import { Connect } from './Connect.js';
import { Close } from './icons.js';
import { backCloses } from './opener.js';
import { making, Room } from './opening/Room.js';
import { PasteAgent } from './PasteAgent.js';

const LOOKS = 3000;
/**
 * The first agent of a new account (one-agent.ts): the line to paste to any agent over their marks, where the sign-in stood,
 * its ring as lines (opening/Room.tsx). The moment one is let in the ring is made, and it goes by itself, whichever way it came: a pasted line, an
 * app's own sign-in, or an agent that asked first (src/connector/knock.ts). Their own page stays one tap away.
 * `onBack`: for one who had an agent and has none left, over the work they spoke to; the app sees who comes (App.tsx noneIn). Escape
 * puts the line away first, where one hangs over it.
 */
export function OneAgent({ onBack, ...first }: { onBack: () => void; face?: undefined; onPerson?: undefined; onIn?: undefined } | { onBack?: undefined; face: ReactNode; onPerson: () => void; onIn: (me: Me) => void }): JSX.Element {
  const done = useRef(first.onIn); done.current = first.onIn;
  const [came, setCame] = useState(false), look = useRef((): void => undefined);
  useEffect(() => (onBack ? backCloses(() => onBack()) : undefined), []);
  useEffect(() => {
    if (onBack) { const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !document.querySelector('.cl-paste')) { e.stopPropagation(); onBack(); } }; addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true); }
    let live = true, goes = 0;
    look.current = () => { if (document.visibilityState === 'visible') void api.me().then((m) => { if (live && !m.needsAgent) { live = false; setCame(true); goes = window.setTimeout(() => done.current?.(m), making()); } }, () => undefined); };
    const t = window.setInterval(() => look.current(), LOOKS), back = (): void => look.current();
    document.addEventListener('visibilitychange', back);
    return () => { live = false; clearInterval(t); clearTimeout(goes); document.removeEventListener('visibilitychange', back); };
  }, []);
  return <Room title="Bring your agent" made={came} end={onBack ? <button className="round" type="button" aria-label="Back to the work" onClick={onBack}><Close /></button> : <button className="round" type="button" aria-label="You" onClick={first.onPerson}>{first.face}</button>}>
    <PasteAgent onPaired={() => look.current()}><Connect still /></PasteAgent>
  </Room>;
}
