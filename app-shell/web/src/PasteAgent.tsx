import { useEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { api } from './api.js';
import { mayOf } from './Connections.js';
import { copySoon } from './copy-soon.js';

/*
 * Paste to any agent: a line with a one-time code (src/connector/pair.ts) for an agent that can fetch an address, its five
 * minutes running round the button. One component for both places it stands: Profile > AI apps (Linkup.tsx) and the
 * curtain, Connect your agents (App.tsx). Only a tap makes a code. The line is also on screen, whole, for a browser that
 * refuses the copy and for an agent that reads the page.
 * It stands under the apps that sign their person in with a tap, and is drawn as another thing than they are: they are faces on a
 * raised card, this is an outline with a prompt in it, for an agent that can send a request itself. The faces stay where they are
 * while a line is out, so nothing moves under the finger and an app that has a face is seen to have one.
 */
/** What a pairing line lets an agent do (src/connector/pair.ts PAIRED), said before it is handed over. */
export const PAIRS = ['pages:create', 'pages:edit', 'comments'];
const LIVES = 300, LOOKS = 4000;
const I = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const COPY = <svg {...I}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>;
/** A prompt: what this is for runs commands. */
const PROMPT = <svg {...I} width={24} height={24}><path d="M5 7.5l4.5 4.5L5 16.5M12.5 17H19" /></svg>;
const DONE = <svg {...I}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const SAYS = { copied: 'Copied', no: 'Not copied', in: 'Connected' } as const;
export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function PasteAgent({ on = true, onPaired, children }: {
  /** Whether it is in sight. The curtain keeps what it holds when it folds: out of sight, the line and its timers are let go. */ on?: boolean;
  /** An agent has taken the code. */ onPaired?: () => void;
  /** The apps that need no line, over it. */ children?: ReactNode;
}): JSX.Element {
  const [line, setLine] = useState<{ text: string; until: number } | null>(null);
  const [left, setLeft] = useState(0);
  const [said, setSaid] = useState<keyof typeof SAYS | null>(null);
  const [busy, setBusy] = useState(false);
  const paired = useRef(onPaired); paired.current = onPaired;
  /** Which time in sight this is: a code that comes back after it was folded away is not shown, nor counted. */
  const sight = useRef(0);
  useEffect(() => () => { sight.current++; setLine(null); setSaid(null); }, [on]);
  useEffect(() => {
    if (!line) return;
    let live = true;
    const tick = (): void => { const s = Math.ceil((line.until - Date.now()) / 1000); setLeft(Math.max(0, s)); if (s <= 0) setLine(null); };
    tick();
    const t = window.setInterval(tick, 1000);
    // Taken by an agent, the line has done its work and goes. One out of time waits no more either, and was taken by nobody.
    const look = window.setInterval(() => { if (document.visibilityState === 'visible') void api.pairWaits().then((w) => { if (live && w === false && Date.now() < line.until) { setLine(null); setSaid('in'); paired.current?.(); } }); }, LOOKS);
    return () => { live = false; clearInterval(t); clearInterval(look); };
  }, [line]);
  // What a copy came to is said for a moment; that an agent is in stays until the next tap.
  useEffect(() => { if (!said || said === 'in') return; const t = window.setTimeout(() => setSaid(null), 2400); return () => clearTimeout(t); }, [said]);
  const tap = (): void => {
    if (busy) return;
    const now = sight.current, tell = (ok: boolean): void => { if (now === sight.current) setSaid(ok ? 'copied' : 'no'); };
    if (line) { void copySoon(Promise.resolve(line.text)).then(tell); return; }
    const at = Date.now(), made = api.pair().then((r) => r.prompt);
    setBusy(true); setSaid(null);
    void copySoon(made).then(tell);
    void made.then((text) => { if (now === sight.current) setLine({ text, until: at + LIVES * 1000 }); }, () => undefined).then(() => setBusy(false));
  };
  return <div className="paste">
    {children}
    <button className="tap pair" type="button" aria-busy={busy} data-live={line ? '' : undefined} onClick={tap}>
      {PROMPT}
      <span className="pair-name">Any other agent<small>{mayOf(PAIRS)}</small></span>
      {line && <time className="pair-left" aria-label={`${left} seconds left`}>{clock(left)}</time>}
      <span className="pair-do" data-said={said ?? undefined}>
        {line && <svg className="pair-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="21" pathLength={LIVES} strokeDasharray={`${left} ${LIVES}`} /></svg>}
        {said === 'copied' || said === 'in' ? DONE : COPY}
      </span>
    </button>
    {line && <p className="pair-line">{line.text}</p>}
    <div className="pair-said" role="status">{said ? SAYS[said] : ''}</div>
  </div>;
}
