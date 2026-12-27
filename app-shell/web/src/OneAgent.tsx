import { useEffect, useRef, type JSX, type ReactNode } from 'react';
import { api, type Me } from './api.js';
import { Connect } from './Connect.js';
import { PasteAgent } from './PasteAgent.js';

const LOOKS = 3000;
/**
 * The first agent of a new account (one-agent.ts): the line to paste to any agent over the dial of their marks, as the
 * curtain has them, alone on the screen. It goes by itself the moment one is let in, whichever way it came: a pasted line, an
 * app's own sign-in, or an agent that asked first (src/connector/knock.ts). Their own page stays one tap away.
 */
export function OneAgent({ face, onPerson, onIn }: { face: ReactNode; onPerson: () => void; onIn: (me: Me) => void }): JSX.Element {
  const done = useRef(onIn); done.current = onIn;
  const look = useRef((): void => undefined);
  useEffect(() => {
    let live = true;
    look.current = () => { if (document.visibilityState === 'visible') void api.me().then((m) => { if (live && !m.needsAgent) { live = false; done.current(m); } }, () => undefined); };
    const t = window.setInterval(() => look.current(), LOOKS), back = (): void => look.current();
    document.addEventListener('visibilitychange', back);
    return () => { live = false; clearInterval(t); document.removeEventListener('visibilitychange', back); };
  }, []);
  return <main className="one-agent" aria-labelledby="one-agent-name">
    <header className="one-agent-top"><img src="/wordmark.png" alt="tiffin" width="46" height="20" /><button className="round tap" type="button" aria-label="You" onClick={onPerson}>{face}</button></header>
    <section>
      <h1 id="one-agent-name">Bring your agent</h1>
      <PasteAgent onPaired={() => look.current()}><Connect /></PasteAgent>
    </section>
  </main>;
}
