import { useEffect, useLayoutEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { api } from './api.js';
import { McpLogo } from './Connect.js';
import { mayOf } from './Connections.js';
import { cloth, clothLit, type Hung } from './cloth.js';
import { LIFT } from './cloth-shape.js';
import { copySoon } from './copy-soon.js';
import { Back } from './icons.js';
import { backCloses } from './opener.js';

/*
 * Paste to any agent: a line with a one-time code (src/connector/pair.ts) for an agent that can fetch an address. The button stands in
 * Profile (Profile.tsx), in Profile > AI apps (Linkup.tsx) and in the curtain, Connect your agents (App.tsx); the line itself hangs on the
 * cloth that comes down over whichever it is (cloth.ts), its five minutes running round beside Copy. Only a tap makes a code. The line is
 * whole on screen, for a browser that refuses the copy and for an agent that reads the page. Back, a press under the cloth, a pull up
 * on it and Escape close it; the line is still the same one when it is opened again, for the one already pasted would end with a new one.
 */
/** What a pairing line lets an agent do (src/connector/pair.ts PAIRED), said before it is handed over. */
export const PAIRS = ['pages:create', 'pages:edit', 'comments'];
const LIVES = 300, LOOKS = 4000, SAID = 2400, LEAVES = 1700;
interface Line { text: string; until: number }
let kept: Line | null = null;
const alive = (l: Line | null): l is Line => l !== null && Date.now() < l.until;
/** The line as it is laid out: what it says, its addresses told apart, and its code under it. */
export function lineParts(text: string): { say: [string, boolean][]; name: string; code: string } {
  const n = text.lastIndexOf('\n'), tail = n < 0 ? '' : text.slice(n + 1), at = tail.lastIndexOf(': ');
  const say = (at < 0 ? text : text.slice(0, n)).split(/(https?:\S+?(?=[.]? |[.]?$))/g).filter(Boolean).map((t): [string, boolean] => [t, /^https?:/.test(t)]);
  return { say, name: at < 0 ? '' : tail.slice(0, at), code: at < 0 ? '' : tail.slice(at + 2) };
}
const I = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const COPY = <svg {...I} strokeWidth={1.75}><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path d="M15.5 5.5a2 2 0 0 0-2-2h-7a2.5 2.5 0 0 0-2.5 2.5v7a2 2 0 0 0 2 2" /></svg>;
const AGAIN = <svg {...I} strokeWidth={1.75}><path d="M5 12a7 7 0 1 0 2.3-5.2M5 4.5v4h4" /></svg>;
const DONE = <svg {...I}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const SAYS = { copied: 'Copied', no: 'Not copied', in: 'Connected' } as const;
export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const Ring = ({ left }: { left: number }): JSX.Element => <svg className="pair-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="21" pathLength={LIVES} strokeDasharray={`${left} ${LIVES}`} /></svg>;
/** How long the line in hand has left, each second, for the button it was made with; 0 with none. */
function useKept(on: boolean): number {
  const now = (): number => (alive(kept) ? Math.ceil((kept.until - Date.now()) / 1000) : 0), [left, setLeft] = useState(now);
  useEffect(() => { if (!on) return; setLeft(now()); const t = window.setInterval(() => setLeft(now()), 1000); return () => clearInterval(t); }, [on]);
  return left && now();
}

export function PasteAgent({ on = true, onPaired, children }: {
  /** Whether it is in sight. The curtain keeps what it holds when it folds: out of sight, the cloth goes up and its timers are let go. */ on?: boolean;
  /** An agent has taken the code. */ onPaired?: () => void;
  /** What stands under the button. */ children?: ReactNode;
}): JSX.Element {
  const [line, setLine] = useState<Line | null>(null), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false);
  const left = useKept(on);
  /** Which time in sight this is: a code that comes back after it was folded away is not shown, nor counted. */
  const sight = useRef(0), button = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState<{ ok: boolean } | null>(null);
  useEffect(() => () => { sight.current++; setLine(null); setFailed(false); }, [on]);
  const hand = (): void => {
    if (busy) return;
    const now = sight.current, tell = (ok: boolean): void => { if (now === sight.current) setCopied({ ok }); };
    if (alive(kept)) { const l = kept; void copySoon(Promise.resolve(l.text)).then(tell); setLine(l); return; }
    const at = Date.now(), made = api.pair().then((r) => r.prompt);
    setBusy(true); setFailed(false); clothLit();
    void copySoon(made).then(tell);
    void made.then((text) => { kept = { text, until: at + LIVES * 1000 }; if (now === sight.current) setLine(kept); }, () => { if (now === sight.current) setFailed(true); }).then(() => setBusy(false));
  };
  return <div className="paste">
    <button className="tap pair" type="button" aria-busy={busy} aria-expanded={line !== null} data-live={left > 0 || undefined} ref={button} onClick={hand}>
      <McpLogo size={24} />
      <span className="pair-name">Paste to any agent<small>{mayOf(PAIRS)}</small></span>
      {left > 0 && <time aria-label={`${left} seconds left`}>{clock(left)}</time>}
      <span className="pair-do">{left > 0 && <Ring left={left} />}{COPY}</span>
    </button>
    <div className="pair-said" role="status">{failed ? SAYS.no : ''}</div>
    {children}
    {line && <OnCloth line={line} copied={copied} onHand={hand} onPaired={onPaired} onClose={() => { setLine(null); setCopied(null); button.current?.focus({ preventScroll: true }); }} />}
  </div>;
}

/** The line, on the cloth. */
function OnCloth({ line, copied, onHand, onPaired, onClose }: { line: Line; copied: { ok: boolean } | null; onHand: () => void; onPaired?: () => void; onClose: () => void }): JSX.Element {
  const [left, setLeft] = useState(Math.max(0, Math.ceil((line.until - Date.now()) / 1000))), [said, setSaid] = useState<keyof typeof SAYS | null>(null);
  const box = useRef<HTMLDivElement>(null), paired = useRef(onPaired), close = useRef(onClose), hung = useRef<Hung | null>(null), gone = useRef(false);
  paired.current = onPaired; close.current = onClose;
  const c = cloth();
  /** What is under it is not reached by a key while it hangs there. */
  const still = (on: boolean): void => { document.querySelector('.app')?.toggleAttribute('inert', on); };
  /** Up: it leaves the screen with what it says still on it, and the button has the focus again. */
  const up = useRef((ms = LIFT): void => { if (gone.current || !hung.current) return; gone.current = true; still(false); c.drop(hung.current, ms, () => close.current()); }).current;
  useLayoutEffect(() => {
    const u: Hung = { kind: 'paste', height: () => Math.min(box.current?.offsetHeight ?? 0, innerHeight - 96), away: (why) => { if (why === 'taken') { gone.current = true; still(false); close.current(); } else up(320); } };
    hung.current = u; clothLit(); (document.activeElement as HTMLElement | null)?.blur?.(); still(true); c.take(u, () => box.current?.focus({ preventScroll: true }));
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); up(); } };
    addEventListener('keydown', key, true); const back = backCloses(() => up());
    return () => { removeEventListener('keydown', key, true); back(); if (!gone.current) { still(false); c.drop(u, 1); } };
  }, []);
  useEffect(() => { if (copied) setSaid(copied.ok ? 'copied' : 'no'); }, [copied]);
  // What a copy came to is said for a moment; that an agent is in, until the cloth has gone.
  useEffect(() => { if (!said || said === 'in') return; const t = window.setTimeout(() => setSaid(null), SAID); return () => clearTimeout(t); }, [said, copied]);
  useEffect(() => {
    let live = true;
    const tick = (): void => setLeft(Math.max(0, Math.ceil((line.until - Date.now()) / 1000)));
    tick(); c.fit();
    const t = window.setInterval(tick, 1000);
    // Taken by an agent, the line has done its work and goes. One out of time waits no more either, and was taken by nobody.
    let leave = 0; const look = window.setInterval(() => { if (document.visibilityState === 'visible' && Date.now() < line.until) void api.pairWaits().then((w) => {
      if (!live || w !== false || Date.now() >= line.until) return;
      if (kept === line) kept = null; clearInterval(look); clearInterval(t); setSaid('in'); paired.current?.(); leave = window.setTimeout(() => up(), LEAVES);
    }); }, LOOKS);
    return () => { live = false; clearInterval(t); clearInterval(look); clearTimeout(leave); };
  }, [line]);
  const { say, name, code } = lineParts(line.text), old = left === 0 && said !== 'in';
  return createPortal(<>
    <button className="cloth-veil" type="button" aria-hidden="true" tabIndex={-1} onClick={() => up()} />
    {createPortal(<div className="cl-paste" role="dialog" aria-label="Paste to any agent" tabIndex={-1} ref={box} data-old={old || undefined}>
      <button className="tap cl-back" type="button" aria-label="Back" onClick={() => up()}><Back /></button>
      <div className="cl-body"><h2>Paste to any agent</h2>
      <p className="cl-line">{say.map(([t, b], i) => (b ? <b key={i}>{t}</b> : t))}</p>
      <p className="cl-code"><span>{name}</span><b>{code}</b></p>
      <div className="cl-acts">
        <button className="tap cl-copy" type="button" onClick={onHand}>{old ? AGAIN : said === 'copied' || said === 'in' ? DONE : COPY}<span role="status">{old ? 'New code' : said ? SAYS[said] : 'Copy'}</span></button>
        <i className="cl-ring"><svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="26" /><circle cx="28" cy="28" r="26" pathLength={LIVES} strokeDasharray={`${left} ${LIVES}`} /></svg><time aria-label={`${left} seconds left`}>{clock(left)}</time></i>
      </div></div>
    </div>, c.inner)}
  </>, document.body);
}
