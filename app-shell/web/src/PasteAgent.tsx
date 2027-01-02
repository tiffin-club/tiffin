import { useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { api } from './api.js';
import { McpLogo } from './Connect.js';
import { mayOf } from './Connections.js';
import { cloth, clothLit, type Hung } from './cloth.js';
import { LIFT } from './cloth-shape.js';
import { dyeOf, GOES, type Goes } from './agents.js';
import { Ai } from './Beside.js';
import { copySoon } from './copy-soon.js';
import { Face } from './Faces.js';
import { feel } from './feel.js';
import { firstOf } from './guest.js';
import { Back, Key, Up } from './icons.js';
import { backCloses } from './opener.js';
import { SLIP, slipFrames } from './slip.js';
import { ACCEPT, PutUp } from './upload.js';

/*
 * Paste to any agent: a line with a one-time code (src/connector/pair.ts) for an agent that can fetch an address. The button stands in
 * Profile (Profile.tsx), in Profile > AI apps (Linkup.tsx) and in the curtain, Connect your agents (App.tsx); the line itself hangs on the
 * cloth that comes down over whichever it is (cloth.ts), under the six places it is pasted in: one press on a face copies the line, sends it
 * into the face (slip.ts), shows the place it is pasted in as it will look there, and opens that AI. That place is still there when they come back;
 * with nobody in yet, a file the AI made can be put up from it. Only a tap makes a code; its five minutes run round Copy. The code unfolds into the whole line,
 * and does so by itself in a browser that refuses the copy. Back, a press under the cloth, a pull up on it and Escape close it; the line is still the same one when it is opened again, for the one already pasted would end with a new one.
 */
/** What a pairing line lets an agent do (src/connector/pair.ts PAIRED), said before it is handed over. */
export const PAIRS = ['pages:create', 'pages:edit', 'comments'];
const LIVES = 300, LOOKS = 4000, SAID = 2400, SENT = 4000, LEAVES = 1700;
export interface Line { text: string; until: number }
let kept: Line | null = null;
const alive = (l: Line | null): l is Line => l !== null && Date.now() < l.until;
/** The line as it is laid out: what it says, its addresses told apart, and its code under it. */
export function lineParts(text: string): { say: [string, boolean][]; name: string; code: string } {
  const n = text.lastIndexOf('\n'), tail = n < 0 ? '' : text.slice(n + 1), at = tail.lastIndexOf(': ');
  const say = (at < 0 ? text : text.slice(0, n)).split(/(https?:\S+?(?=[.]? |[.]?\n|[.]?$))/g).filter(Boolean).map((t): [string, boolean] => [t, /^https?:/.test(t)]);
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
    {line && <OnCloth line={line} copied={copied} onHand={hand} waits={api.pairWaits} onPaired={() => { if (kept === line) kept = null; onPaired?.(); }} onClose={() => { setLine(null); setCopied(null); button.current?.focus({ preventScroll: true }); }} />}
  </div>;
}

/** The first work of an open source project: the line names it, and hangs on the cloth as any other does. */
export function MakeFirst({ url, out }: { url: string; /** Signed out: the way in comes first. */ out?: () => void }): JSX.Element {
  const [line, setLine] = useState<Line | null>(null), [copied, setCopied] = useState<{ ok: boolean } | null>(null), [busy, setBusy] = useState(false), here = useRef(true), button = useRef<HTMLButtonElement>(null);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const hand = (): void => {
    if (out) { out(); return; } if (busy) return; setCopied(null);
    if (alive(line)) { void copySoon(Promise.resolve(line.text)).then((ok) => setCopied({ ok })); return; }
    // Its code takes the place of the one in hand, which ends with it.
    const at = Date.now(), made = api.pair(url).then((r) => r.prompt); kept = null; setBusy(true); clothLit(); void copySoon(made).then((ok) => { if (here.current) setCopied({ ok }); });
    void made.then((text) => { if (here.current) setLine({ text, until: at + LIVES * 1000 }); }, () => undefined).then(() => { if (here.current) setBusy(false); });
  };
  return <><button className="lib-first" type="button" ref={button} aria-busy={busy} onClick={hand}>Make the first</button>
    {line && <OnCloth line={line} copied={copied} onHand={hand} waits={api.pairWaits} onClose={() => { setLine(null); setCopied(null); button.current?.focus({ preventScroll: true }); }} />}</>;
}

/** What is carried over with the line, where it is more than a code: what they would change, and the work's own picture. */
export interface Carries { words: string; cover?: string; color: string; name: string; /** What it is for, where it is no version of a work. */ label?: string }
/** The line, on the cloth. */
export function OnCloth({ line, copied, waits, of, first, onHand, onTo, onFile, onPaired, onClose }: { line: Line; copied: { ok: boolean } | null; /** Whether it still waits for an AI, and which one came. */ waits: () => Promise<{ waits: boolean; by?: string } | null>;
  of?: Carries; /** The AI that was pressed before the cloth came down: it comes on the place, and opens once the line is copied. */ first?: Goes | null; onHand: () => void; /** The line goes to this one. */ onTo?: (g: Goes) => void; /** The file an AI made and could not send. */ onFile?: (f: File) => void; onPaired?: () => void; onClose: () => void }): JSX.Element {
  const [left, setLeft] = useState(Math.max(0, Math.ceil((line.until - Date.now()) / 1000))), [said, setSaid] = useState<keyof typeof SAYS | null>(null);
  /** The AI that is in, by the name it gave; '' for one that gave none. */
  const [came, setCame] = useState<string | null>(null);
  /** The place the line is pasted in, shown; where it is being sent; whether all of it is read; and whether they came back with nobody in. */
  const [to, setTo] = useState<Goes | null>(first ?? null), [gives, setGives] = useState<Goes | null>(null), [open, setOpen] = useState(false), [late, setLate] = useState(false);
  const up1 = useContext(PutUp), put = onFile ?? up1, file = useRef<HTMLInputElement>(null), went = useRef(false), at = useRef(to), look = useRef<() => Promise<boolean>>(async () => false);
  /** The height the cloth is on its way through, and where the pressed face stood before the place was shown. */
  const tall = useRef<number | null>(null), was = useRef<{ h: number; face: DOMRect | null }>({ h: 0, face: null });
  const box = useRef<HTMLDivElement>(null), paired = useRef(onPaired), asked = useRef(waits), close = useRef(onClose), hung = useRef<Hung | null>(null), gone = useRef(false);
  const slip = useRef<HTMLDivElement>(null), fold = useRef<HTMLDivElement>(null), later = useRef<number[]>([]), run = useRef(0);
  paired.current = onPaired; asked.current = waits; close.current = onClose; at.current = to;
  const c = cloth();
  /** What is under it is not reached by a key while it hangs there. */
  const still = (on: boolean): void => { document.querySelector('.app')?.toggleAttribute('inert', on); };
  /** Up: it leaves the screen with what it says still on it, and the button has the focus again. */
  const up = useRef((ms = LIFT): void => { if (gone.current || !hung.current) return; gone.current = true; later.current.forEach(clearTimeout); still(false); c.drop(hung.current, ms, () => close.current()); }).current;
  useLayoutEffect(() => {
    const u: Hung = { kind: 'paste', height: () => tall.current ?? Math.min(box.current?.offsetHeight ?? 0, innerHeight - 96), away: (why) => { if (why === 'taken') { gone.current = true; still(false); close.current(); } else up(320); } };
    hung.current = u; clothLit(); (document.activeElement as HTMLElement | null)?.blur?.(); still(true); c.take(u, () => box.current?.focus({ preventScroll: true }));
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (at.current) turn(null); else up(); } };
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
  /** To the place the line is pasted in, or back to the choice of them. */
  const turn = (g: Goes | null): void => {
    was.current = { h: Math.min(box.current?.offsetHeight ?? 0, innerHeight - 96), face: g && box.current?.querySelector(`[data-goes="${g.id}"] .by-ai`)?.getBoundingClientRect() || null };
    if (!g) { later.current.forEach(clearTimeout); later.current = []; went.current = false; setLate(false); }
    setOpen(false); setGives(null); setTo(g);
  };
  // The pressed face goes to where it stands in its own field, and the cloth takes the height that needs.
  useLayoutEffect(() => {
    const from = was.current.h, goal = Math.min(box.current?.offsetHeight ?? 0, innerHeight - 96); if (!from) return;
    cancelAnimationFrame(run.current); box.current?.focus({ preventScroll: true }); if (calm()) { c.fit(); return; }
    const f = box.current?.querySelector<HTMLElement>('.cl-field .by-ai'), r = was.current.face, q = f?.getBoundingClientRect(), t0 = performance.now();
    if (f && r && q) f.animate([{ transform: `translate(${r.left + r.width / 2 - q.left - q.width / 2}px,${r.top + r.height / 2 - q.top - q.height / 2}px) scale(${r.width / q.width})` }, { transform: 'none' }], { duration: SLIP.lands, easing: EASE });
    const step = (now: number): void => { const k = Math.min(1, Math.max(0, now - t0) / SLIP.lands); tall.current = k < 1 ? from + (goal - from) * (1 - (1 - k) ** 4) : null; c.fit(); if (k < 1) run.current = requestAnimationFrame(step); };
    step(t0);
  }, [to]);
  useEffect(() => (to ? backCloses(() => turn(null)) : undefined), [to]);
  // With the place the cloth takes the AI's hue, as it moves anyway: nothing is drawn beside the line on its way. Then the hue of whoever came in.
  const hue = dyeOf(came || to?.name); useEffect(() => { c.dye(hue, 300); }, [hue]);
  /** The AI, in a new tab. A browser that keeps it shut leaves them at the place, whose own button opens it. */
  const opens = (g: Goes): void => { later.current.forEach(clearTimeout); later.current = []; const w = window.open(g.to, '_blank'); went.current = Boolean(w); if (w) try { w.opener = null; } catch { /* already its own */ } };
  /** A face is pressed: the line is copied within the press, goes into the face, the place it is pasted in stands there, and the AI opens. */
  const send = (g: Goes): void => {
    if (gives || left === 0) return;
    const got = copySoon(Promise.resolve(line.text)); onTo?.(g); void got.then((ok) => { if (gone.current) return; if (ok) setSaid('copied'); else unsent(); });
    if (open) reads(false);
    const s = slip.current, f = box.current?.querySelector<HTMLElement>(`[data-goes="${g.id}"] > span`), after = (ms: number, then: () => void): void => { later.current.push(window.setTimeout(then, ms)); };
    after(SLIP.ms + SLIP.hold, () => void got.then((ok) => { if (ok && at.current === g && !gone.current) opens(g); }));
    if (calm() || !s?.animate || !f) { turn(g); return; }
    const r = s.getBoundingClientRect(), q = f.getBoundingClientRect();
    setGives(g); s.animate(slipFrames(q.left + q.width / 2 - r.left - r.width / 2, q.top + q.height / 2 - r.top - r.height / 2), { duration: SLIP.ms, easing: 'linear', fill: 'forwards' });
    f.animate([{ transform: 'scale(1)' }, { transform: 'scale(.94)', offset: .3 }, { transform: 'scale(1)', offset: .7 }, { transform: 'scale(1.06)', offset: .9 }, { transform: 'scale(1)' }], { duration: SLIP.ms + 60, easing: EASE });
    after(SLIP.ms, () => { feel('tick'); turn(g); });
  };
  /** Pressed again at the place, it is copied anew and only goes. */
  const goes = (g: Goes): void => { void copySoon(Promise.resolve(line.text)).then((ok) => { if (!gone.current) setSaid(ok ? 'copied' : 'no'); }); opens(g); };
  /** Not copied, so nothing opens: they are back at the choice, with all of the line there. */
  const unsent = (): void => { later.current.forEach(clearTimeout); later.current = []; if (at.current) turn(null); setGives(null); slip.current?.getAnimations?.().forEach((x) => x.cancel()); requestAnimationFrame(refused); };
  // Pressed before the cloth was there: its AI opens as long after as from here, and not before the line is copied. The wait is begun as the
  // cloth comes, within that press: a tab asked for from a wait begun later is one nobody pressed for, and Safari keeps it shut.
  const goes0 = useRef(first ?? null), due = useRef(false), is = useRef(copied); is.current = copied;
  const goesFirst = (): void => { const g = goes0.current; if (!g || !due.current || !is.current) return; goes0.current = null; if (is.current.ok && at.current === g && !gone.current) opens(g); };
  useLayoutEffect(() => { if (goes0.current) later.current.push(window.setTimeout(() => { due.current = true; goesFirst(); }, SLIP.ms + SLIP.hold)); }, []);
  useEffect(goesFirst, [copied]);
  // Nothing was copied: it says so, and all of the line is there to be chosen by hand.
  const refused = (): void => { setSaid('no'); if (!fold.current?.offsetHeight) reads(true); };
  useEffect(() => { if (copied?.ok) setSaid('copied'); else if (copied) { if (at.current) unsent(); else refused(); } }, [copied]);
  // What a copy came to is said for a moment.
  useEffect(() => { if (!said) return; const t = window.setTimeout(() => setSaid(null), to ? SENT : SAID); return () => clearTimeout(t); }, [said, copied, to]);
  useEffect(() => {
    let live = true;
    const tick = (): void => setLeft(Math.max(0, Math.ceil((line.until - Date.now()) / 1000)));
    tick(); setLate(false); c.fit();
    const t = window.setInterval(tick, 1000);
    // Taken by an agent, the line has done its work and goes. One out of time waits no more either, and was taken by nobody.
    let leave = 0;
    /** Whether it still waits for an agent. */
    look.current = async () => {
      const w = await asked.current(); if (!live || Date.now() >= line.until) return false;
      if (w?.waits !== false) return w?.waits === true;
      live = false; clearInterval(looks); clearInterval(t); later.current.forEach(clearTimeout); setCame(w.by ?? ''); paired.current?.(); leave = window.setTimeout(() => up(), LEAVES); return false;
    };
    const looks = window.setInterval(() => { if (document.visibilityState === 'visible' && Date.now() < line.until) void look.current(); }, LOOKS);
    // Back from the AI with nobody in: it may have made a file and not have been able to send it.
    const back = (): void => { if (document.visibilityState === 'visible' && went.current) void look.current().then((waits) => { if (waits && live && at.current) setLate(true); }); };
    document.addEventListener('visibilitychange', back);
    return () => { live = false; document.removeEventListener('visibilitychange', back); clearInterval(t); clearInterval(looks); clearTimeout(leave); };
  }, [line]);
  const { say, name, code } = lineParts(line.text), old = left === 0 && came === null, asks = old ? 'New code' : said ? SAYS[said] : 'Copy';
  const ring = <button className="cl-copy" type="button" aria-label={asks} onClick={onHand}><svg className="cl-ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22.5" /><circle cx="24" cy="24" r="22.5" pathLength={LIVES} strokeDasharray={`${left} ${LIVES}`} /></svg>{old ? AGAIN : said === 'copied' ? DONE : COPY}</button>;
  return createPortal(<>
    <button className="cloth-veil" type="button" aria-hidden="true" tabIndex={-1} onClick={() => up()} />
    {createPortal(<div className="cl-paste" role="dialog" aria-label={of ? of.label ?? `Make your version of ${of.name}` : 'Paste to any agent'} tabIndex={-1} ref={box} data-old={old || undefined} data-to={to ? '' : undefined} data-gives={gives ? '' : undefined} data-came={came === null ? undefined : ''}>
      <button className="tap cl-back" type="button" aria-label="Back" onClick={() => (to ? turn(null) : up())}><Back /></button>
      {to ? <div className="cl-body" key="place"><h2>{`Paste it in ${to.name}`}</h2>
        <button className="cl-field" type="button" disabled={old} aria-label={`Open ${to.name} and paste`} onClick={() => goes(to)}><Ai app={to.wears} /><span className="cl-typed"><span data-whole={of ? '' : undefined}>{of ? firstOf(line.text) : line.text}</span><u /></span><i><Up /></i><em aria-hidden="true">Paste</em></button>
        <div className="cl-acts"><button className="cl-goes" type="button" disabled={old} onClick={() => goes(to)}>{`Open ${to.name}`}</button>
          {late && put && <button className="cl-add" type="button" onClick={() => file.current?.click()}>Add the file</button>}{ring}</div>
        <input ref={file} type="file" hidden accept={of ? '.html,.htm,text/html' : ACCEPT} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f && put) { put(f); up(); } }} /></div>
      : <div className="cl-body" key="choice"><h2>Paste to any agent</h2>
      <div className="cl-six">{GOES.map((g, i) => <button key={g.id} className="cl-ai" type="button" data-goes={g.id} data-at={gives === g || undefined} style={{ '--i': i } as CSSProperties} onClick={() => send(g)}>
        <span><Ai app={g.wears} />{g.types && <u>{TYPES}</u>}</span><b>{g.name}</b></button>)}</div>
      <div className="cl-slip" ref={slip}>
        <div className="cl-fold" ref={fold} aria-hidden={!open}><p className="cl-line">{say.map(([t, b], i) => (b ? <b key={i}>{t}</b> : t))}{name && <span>{`\n${name}: ${code}`}</span>}</p></div>
        <div className="cl-row">
          <button className="cl-code" type="button" aria-expanded={open} aria-label="Read the message" data-of={of ? '' : undefined} onClick={() => reads(!open)}>{of && <i style={{ backgroundColor: of.color, ...(of.cover ? { backgroundImage: `url("${of.cover}")` } : {}) }} />}<b>{of ? `“${of.words}”` : code}</b><span>{of && <Key />}{old ? 'Expired' : said ? SAYS[said] : <time aria-label={`${left} seconds left`}>{clock(left)}</time>}{FOLD}</span></button>
          {ring}
        </div>
      </div></div>}
      {came !== null && <div className="cl-came"><Face app={came || to?.wears || 'AI'} /><h2>{came ? `${came} is here` : 'Connected'}</h2></div>}
      <p className="tk-sr" role="status">{came !== null ? (came ? `${came} is here` : 'Connected') : old ? 'Expired' : said ? SAYS[said] : ''}</p>
    </div>, c.inner)}
  </>, document.body);
}
