import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { api } from './api.js';
import { McpLogo } from './Connect.js';
import { mayOf } from './Connections.js';
import { cloth, clothLit, type Hung } from './cloth.js';
import { LIFT } from './cloth-shape.js';
import { GOES, type Goes } from './agents.js';
import { Ai } from './Beside.js';
import { copySoon } from './copy-soon.js';
import { Face } from './Faces.js';
import { feel } from './feel.js';
import { Back } from './icons.js';
import { backCloses } from './opener.js';
import { SLIP, slipFrames } from './slip.js';

/*
 * Paste to any agent: a line with a one-time code (src/connector/pair.ts) for an agent that can fetch an address. The button stands in
 * Profile (Profile.tsx), in Profile > AI apps (Linkup.tsx) and in the curtain, Connect your agents (App.tsx); the line itself hangs on the
 * cloth that comes down over whichever it is (cloth.ts), under the six places it is pasted in: one press on a face copies the line, sends it
 * into the face (slip.ts) and opens that AI. Only a tap makes a code; its five minutes run round Copy. The code unfolds into the whole line,
 * and does so by itself in a browser that refuses the copy. Back, a press under the cloth, a pull up on it and Escape close it; the line is still the same one when it is opened again, for the one already pasted would end with a new one.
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
const TYPES = <svg {...I}><path d="M6 8l4 4-4 4M13 16h5" /></svg>;
const FOLD = <svg {...I}><path d="M7 10l5 5 5-5" /></svg>;
const SAYS = { copied: 'Copied', no: 'Not copied' } as const;
const calm = (): boolean => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const EASE = 'cubic-bezier(.22,1,.36,1)';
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
  /** The AI that is in, by the name it gave; '' for one that gave none. */
  const [came, setCame] = useState<string | null>(null);
  /** Where the line was sent, where it is being sent, and whether all of it is read. */
  const [to, setTo] = useState<Goes | null>(null), [gives, setGives] = useState<Goes | null>(null), [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), paired = useRef(onPaired), close = useRef(onClose), hung = useRef<Hung | null>(null), gone = useRef(false);
  const slip = useRef<HTMLDivElement>(null), fold = useRef<HTMLDivElement>(null), later = useRef<number[]>([]), run = useRef(0), shut = useRef<string | null>(null);
  paired.current = onPaired; close.current = onClose;
  const c = cloth();
  /** What is under it is not reached by a key while it hangs there. */
  const still = (on: boolean): void => { document.querySelector('.app')?.toggleAttribute('inert', on); };
  /** Up: it leaves the screen with what it says still on it, and the button has the focus again. */
  const up = useRef((ms = LIFT): void => { if (gone.current || !hung.current) return; gone.current = true; later.current.forEach(clearTimeout); still(false); c.drop(hung.current, ms, () => close.current()); }).current;
  useLayoutEffect(() => {
    const u: Hung = { kind: 'paste', height: () => Math.min(box.current?.offsetHeight ?? 0, innerHeight - 96), away: (why) => { if (why === 'taken') { gone.current = true; still(false); close.current(); } else up(320); } };
    hung.current = u; clothLit(); (document.activeElement as HTMLElement | null)?.blur?.(); still(true); c.take(u, () => box.current?.focus({ preventScroll: true }));
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); up(); } };
    addEventListener('keydown', key, true); const back = backCloses(() => up());
    return () => { removeEventListener('keydown', key, true); back(); later.current.forEach(clearTimeout); cancelAnimationFrame(run.current); if (!gone.current) { still(false); c.drop(u, 1); } };
  }, []);
  /** The whole line, unfolded over its code or folded again; the cloth comes down as far as it takes. */
  const reads = (on: boolean): void => {
    const f = fold.current, all = f?.firstElementChild as HTMLElement | null; if (!f || !all) return;
    setOpen(on); cancelAnimationFrame(run.current);
    const a = f.offsetHeight, full = all.offsetHeight, goal = on ? Math.min(full, Math.max(66, innerHeight - 96 - ((box.current?.offsetHeight ?? 0) - a))) : 0, from = performance.now(), ms = calm() ? 1 : SLIP.unfold;
    f.toggleAttribute('data-scroll', on && goal < full);
    const step = (now: number): void => { const k = Math.min(1, Math.max(0, now - from) / ms); f.style.height = `${a + (goal - a) * (1 - (1 - k) ** 4)}px`; c.fit(); if (k < 1) run.current = requestAnimationFrame(step); };
    step(from); if (ms === 1) step(from + 1);
  };
  /** The AI, in a new tab. A browser that keeps it shut opens it at the next press on the same face, which is then all that press does. */
  const opens = (g: Goes): void => { const w = window.open(g.to, '_blank'); shut.current = w ? null : g.id; if (w) try { w.opener = null; } catch { /* already its own */ } };
  /** A face is pressed: the line is copied within the press, goes into the face, and the AI opens. */
  const send = (g: Goes): void => {
    if (gives || left === 0) return;
    void copySoon(Promise.resolve(line.text)).then((ok) => { if (!ok && !gone.current) refused(); });
    if (shut.current === g.id) { opens(g); return; }
    if (open) reads(false);
    const s = slip.current, f = box.current?.querySelector<HTMLElement>(`[data-goes="${g.id}"] > span`);
    if (calm() || !s?.animate || !f) { setTo(g); opens(g); return; }
    const r = s.getBoundingClientRect(), q = f.getBoundingClientRect(), after = (ms: number, then: () => void): void => { later.current.push(window.setTimeout(then, ms)); };
    setGives(g); const flies = s.animate(slipFrames(q.left + q.width / 2 - r.left - r.width / 2, q.top + q.height / 2 - r.top - r.height / 2), { duration: SLIP.ms, easing: 'linear', fill: 'forwards' });
    f.animate([{ transform: 'scale(1)' }, { transform: 'scale(.94)', offset: .3 }, { transform: 'scale(1)', offset: .62 }, { transform: 'scale(1.1)', offset: .8 }, { transform: 'scale(1)' }], { duration: SLIP.ms + 240, easing: EASE });
    after(SLIP.ms - 60, () => { setTo(g); feel('tick'); });
    after(SLIP.ms + SLIP.hold, () => { opens(g); setGives(null); flies.cancel(); s.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 160, easing: EASE, fill: 'backwards' }); });
  };
  // Nothing was copied: it says so, and all of the line is there to be chosen by hand.
  const refused = (): void => { setSaid('no'); if (!fold.current?.offsetHeight) reads(true); };
  useEffect(() => { if (copied?.ok) setSaid('copied'); else if (copied) refused(); }, [copied]);
  // What a copy came to is said for a moment.
  useEffect(() => { if (!said) return; const t = window.setTimeout(() => setSaid(null), SAID); return () => clearTimeout(t); }, [said, copied]);
  useEffect(() => {
    let live = true;
    const tick = (): void => setLeft(Math.max(0, Math.ceil((line.until - Date.now()) / 1000)));
    tick(); setTo(null); c.fit();
    const t = window.setInterval(tick, 1000);
    // Taken by an agent, the line has done its work and goes. One out of time waits no more either, and was taken by nobody.
    let leave = 0; const look = window.setInterval(() => { if (document.visibilityState === 'visible' && Date.now() < line.until) void api.pairWaits().then((w) => {
      if (!live || w?.waits !== false || Date.now() >= line.until) return;
      if (kept === line) kept = null; clearInterval(look); clearInterval(t); setCame(w.by ?? ''); paired.current?.(); leave = window.setTimeout(() => up(), LEAVES);
    }); }, LOOKS);
    return () => { live = false; clearInterval(t); clearInterval(look); clearTimeout(leave); };
  }, [line]);
  const { say, name, code } = lineParts(line.text), old = left === 0 && came === null, asks = old ? 'New code' : said ? SAYS[said] : 'Copy';
  return createPortal(<>
    <button className="cloth-veil" type="button" aria-hidden="true" tabIndex={-1} onClick={() => up()} />
    {createPortal(<div className="cl-paste" role="dialog" aria-label="Paste to any agent" tabIndex={-1} ref={box} data-old={old || undefined} data-to={to ? '' : undefined} data-gives={gives ? '' : undefined} data-came={came === null ? undefined : ''}>
      <button className="tap cl-back" type="button" aria-label="Back" onClick={() => up()}><Back /></button>
      <div className="cl-body"><h2>{to ? `Paste in ${to.name}` : 'Open and paste'}</h2>
      <div className="cl-six">{GOES.map((g, i) => <button key={g.id} className="cl-ai" type="button" data-goes={g.id} data-at={gives === g || undefined} data-on={to === g || undefined} aria-pressed={to === g} style={{ '--i': i } as CSSProperties} onClick={() => send(g)}>
        <span><Ai app={g.wears} />{g.types && <u>{TYPES}</u>}</span><b>{g.name}</b></button>)}</div>
      <div className="cl-slip" ref={slip}>
        <div className="cl-fold" ref={fold} aria-hidden={!open}><p className="cl-line">{say.map(([t, b], i) => (b ? <b key={i}>{t}</b> : t))}<span>{`\n${name}: ${code}`}</span></p></div>
        <div className="cl-row">
          <button className="cl-code" type="button" aria-expanded={open} aria-label="Read the message" onClick={() => reads(!open)}><b>{code}</b><span>{old ? 'Expired' : said ? SAYS[said] : <time aria-label={`${left} seconds left`}>{clock(left)}</time>}{FOLD}</span></button>
          <button className="cl-copy" type="button" aria-label={asks} onClick={onHand}><svg className="cl-ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22.5" /><circle cx="24" cy="24" r="22.5" pathLength={LIVES} strokeDasharray={`${left} ${LIVES}`} /></svg>{old ? AGAIN : said === 'copied' ? DONE : COPY}</button>
        </div>
      </div></div>
      {came !== null && <div className="cl-came"><Face app={came || to?.wears || 'AI'} /><h2>{came ? `${came} is here` : 'Connected'}</h2></div>}
      <p className="tk-sr" role="status">{came !== null ? (came ? `${came} is here` : 'Connected') : old ? 'Expired' : said ? SAYS[said] : ''}</p>
    </div>, c.inner)}
  </>, document.body);
}
