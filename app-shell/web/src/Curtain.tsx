import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import type { MakeAsk, MakingStep, Meanwhile } from './api.js';
import { Brolly } from './Brolly.js';
import { Back, Close, GoogleG } from './icons.js';
import { McpLogo } from './Connect.js';
import { Markdown } from './Words.js';
import { backOf } from './talked.js';
import { chromeWords } from './first.js';
import { LET_GO, SETTLE, meet, snapFor } from './keyboard.js';
import { followTo, outgrown } from './reach.js';
import { heldOf, restOf } from './grip.js';

export type CurtainState = 'closed' | 'peek' | 'open';

/** A choice the agent offers: a step to go to, an address to open, or folding the curtain. */
export interface Choice { label: string; kind: 'solid' | 'quiet'; icon?: 'google'; go?: string; href?: string; fold?: boolean; /** Said back to the agent as the person's line. */ say?: boolean; /** A store's address to make its tiffin from. */ make?: string; /** A line said again as the person's own. */ retry?: string; /** Text put on the clipboard; the talk stays. */ copy?: string }
/** One step of the talk: what the agent says on reaching it, and what can be answered. */
export interface Step { lines: string[]; choices?: Choice[]; body?: JSX.Element; ask?: string; foldAfter?: number }
/** The talk so far: each step reached, with the answer given to it. A step of free talk carries its own lines. */
export interface Turn { step: string; answer?: string; shown?: Shown[]; lines?: string[]; waiting?: boolean; pics?: string[]; /** The answer was tapped from an offer. */ tapped?: boolean; /** What the agent offered with its own lines. */ choices?: Choice[]; /** A page this turn set making. */ making?: Making; /** Its lines came as they were written. */ streamed?: boolean; /** What Hermes is doing while the turn waits (hermes.ts doingOf). */ doing?: string; /** A small working screen the agent drew with its lines. */ visual?: string; /** The tiffin the talk is turned to (spec 12-11): its capsule takes the curtain's top. */ scope?: string; /** On opening: the sources the greeting was read from (hello.ts). */ sources?: string[]; /** The page or tiffin the agent would make, to start or hide: on opening, or under a reply that asks whether to go (talk.ts asksBack). */ card?: MakeAsk; /** After a Lounge Fork (spec 12-11): the page a twist makes. */ twist?: { brief: string; into: string; from: string } }
/**
 * A page being made from the talk, as its card shows it: when it began, the tiffin it goes in, each step so far; then
 * the page and its link, and how long it took, or why it did not come.
 */
export interface Making { id: number; from: number; /** The run making it, once the server took the ask. */ run?: string; tiffin?: { name: string; fresh: boolean }; steps: MakingStep[]; made?: { id: string; title: string; color: string; link: string; took: number; /** The page's picture: the front the look saw. */ cover?: string | null; /** What it cost tiffin, measured, in US dollars. */ cost?: number | null }; failed?: string; /** Where a failure has a way on: the tap that goes to it (the house's share reached, a ChatGPT to connect). */ help?: { label: string; href: string }; /** Pages of theirs, unopened, to look at until it is made. */ meanwhile?: Meanwhile[] }
/** What the person sent along with an answer, as it shows in the talk. */
export interface Shown { url: string; type: string; name: string }
export const linesOf = (t: Turn, steps: Record<string, Step>): string[] => t.lines ?? steps[t.step]?.lines ?? [];

/**
 * The curtain, an umbrella: it drops and spreads at once, its canopy edge flattening as it opens (styles.css). It is
 * as tall as the talk in it, up to most of the screen; its own height is measured and handed up, so the scene below
 * is pushed to exactly its edge and moves on as the talk grows. A way back is always at its top left: one step of
 * the talk back, or, at the first step, the curtain folds.
 */
export function Curtain({ state, steps, turns, onState, onAnswer, onBack, onBottom, docked, broad = false, ko = false, first = false, over }: {
  /** Down over a page playing in Focus (StageTalk.tsx): the page's title, where the mark stands. It is read from the last thing asked, where what came of it runs past the sheet. */ over?: string;
  /** The person's language is Korean: the curtain's own words are too. */ ko?: boolean;
  /** The first visit on this device: open, its grip says what it is. */ first?: boolean;
  state: CurtainState; /** A panel beside the stage: named and closed at its head, where a window is, with no grip. */ docked?: boolean; /** Over the whole width of a wide window, where others are that panel: it pushes the app down as a phone's does. */ broad?: boolean; steps: Record<string, Step>; turns: Turn[];
  onState: (s: CurtainState) => void; onAnswer: (c: Choice | string) => void; onBack: () => void; onBottom: (px: number) => void;
}): JSX.Element {
  const body = useRef<HTMLDivElement>(null);
  const talk = useRef<HTMLDivElement>(null);
  const last = turns[turns.length - 1];
  const step = last ? steps[last.step] : undefined;
  const now = last?.choices ? { ...step, lines: step?.lines ?? [], choices: last.choices } : step;
  const said = last ? linesOf(last, steps) : [];

  /*
   * The agent talks the way a person texts: on reaching a step it writes for a moment, then its lines come one by one,
   * each after a short pause; what can be answered comes after its last line. Opening the curtain on a talk already
   * said shows it whole.
   */
  const [told, setTold] = useState(Infinity);
  const seen = useRef({ n: turns.length, step: last?.step, waiting: Boolean(last?.waiting) });
  useLayoutEffect(() => {
    const was = seen.current;
    seen.current = { n: turns.length, step: last?.step, waiting: Boolean(last?.waiting) };
    const reached = turns.length > was.n || (turns.length === was.n && turns.length > 1 && last?.step !== was.step);
    const replied = was.waiting && !last?.waiting;
    // A reply that came as it was written is already in sight: it is not told again line by line.
    if (replied && last?.streamed) { setTold(Infinity); return; }
    if (!(reached || replied) || state === 'closed' || matchMedia('(prefers-reduced-motion: reduce)').matches) { setTold(Infinity); return; }
    let k = replied ? 1 : 0;
    setTold(k);
    if (k >= said.length) return;
    let t = 0;
    const next = (): void => { k += 1; setTold(k); if (k < said.length) t = window.setTimeout(next, BETWEEN); };
    t = window.setTimeout(next, replied ? BETWEEN : FIRST);
    return () => clearTimeout(t);
  }, [turns.length, last?.step, last?.waiting]);
  // A reply coming as it is written is in sight already: it is not being told, so what it draws shows as it comes.
  const telling = told < said.length && !last?.streamed;

  /*
   * Open with a keyboard up, the curtain's edge snaps onto the keys (keyboard.ts) and stays on them as they move; when
   * they go, it lets go to the height of its talk.
   */
  const whole = useRef<HTMLDivElement>(null);
  const quick = useRef(0);
  /** Whether the keys are up: then the talk is carried to its newest line, never back to the top of a long reply. */
  const meeted = useRef(false);
  useEffect(() => {
    const vv = window.visualViewport, el = whole.current, b = body.current;
    if (state !== 'open' || !vv || !el || !b) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let held: number | null = null;
    // The window's height before any keyboard: a home-screen app's window shrinks with the keys, so it is kept from before.
    let calm = Math.max(innerHeight, vv.height);
    const move = (from: number, to: string, snap: boolean): void => {
      b.style.height = to;
      const end = b.offsetHeight;
      const how = snap ? snapFor(from, end) : LET_GO;
      if (how && !still && Math.abs(end - from) > 2) b.animate([{ height: from + 'px' }, { height: end + 'px' }], how);
    };
    const follow = (): void => {
      const a = document.activeElement;
      const typing = (a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) && el.contains(a);
      if (!typing) calm = Math.max(innerHeight, vv.height);
      const m = meet({ calm, vvHeight: vv.height, vvTop: vv.offsetTop, inner: innerHeight, typing });
      if (m) {
        el.dataset.meet = '';
        meeted.current = true;
        el.style.setProperty('--meet-top', m.top + 'px');
        if (held !== m.height) { const from = b.offsetHeight; move(from, m.height + 'px', held === null); held = m.height; }
      } else if (held !== null) {
        const from = b.offsetHeight;
        delete el.dataset.meet;
        meeted.current = false;
        el.style.removeProperty('--meet-top');
        held = null;
        move(from, '', false);
      }
    };
    // iOS reports the visible area a beat after the keyboard has moved, and its scroll events trail the pan: while the keys come or go
    // the curtain is read every frame, so no frame draws the page between it and the keys.
    let raf = 0, until = 0;
    const settle = (): void => {
      follow();
      if (performance.now() < until) raf = requestAnimationFrame(settle); else raf = 0;
    };
    const later = (): void => { until = quick.current = performance.now() + SETTLE; if (!raf) raf = requestAnimationFrame(settle); };
    const on = (): void => { follow(); later(); };
    vv.addEventListener('resize', on);
    vv.addEventListener('scroll', on);
    document.addEventListener('focusin', later);
    document.addEventListener('focusout', later);
    follow();
    return () => {
      cancelAnimationFrame(raf);
      vv.removeEventListener('resize', on); vv.removeEventListener('scroll', on);
      document.removeEventListener('focusin', later); document.removeEventListener('focusout', later);
      delete el.dataset.meet; el.style.removeProperty('--meet-top'); b.style.height = '';
    };
  }, [state]);

  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const read = (): void => onBottom(el.offsetHeight);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Whenever the talk grows it follows: to its end, or for a long reply to the reply's first line.
  // Opened, the talk takes at most 70% of the screen; drawn down by its grip, all of it. Folded, it opens at 70% again.
  const [full, setFull] = useState(false);
  const drag = useRef<number | null>(null);
  /** The finger on the grip: where it was last, when, how fast, and the sheet's height when it came down. */
  const hand = useRef<{ y: number; t: number; v: number; h: number } | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  const pull = held === null ? null : heldOf(held);
  const across = useRef<[number, number] | null>(null);
  useEffect(() => { if (state !== 'open') setFull(false); }, [state]);
  const inner = useRef<HTMLDivElement>(null);
  const overNow = useRef(false); overNow.current = over !== undefined;
  /** New is no talk to be followed: it is read from its top. */
  const newNow = useRef(false); newNow.current = last?.step === 'new';
  // Opening, the talk lands on its place at once (owner spec 12-13): a smooth follow ran the whole kept talk past the eye.
  useLayoutEffect(() => {
    if (state !== 'open') return;
    quick.current = Math.max(quick.current, performance.now() + SETTLE);
  }, [state]);
  useLayoutEffect(() => {
    const el = talk.current, content = inner.current;
    if (!el || !content) return;
    // A long reply is read from its first line, under the person's own, not from its end: the follow stops at its top.
    const end = (): void => {
      if (newNow.current) return;
      if (overNow.current) {
        const asks = content.querySelectorAll('[data-is="ask"]'), at = asks.length ? asks[asks.length - 1]!.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 16 : Infinity;
        el.scrollTo({ top: Math.max(0, Math.min(at, el.scrollHeight - el.clientHeight)), behavior: performance.now() < quick.current ? 'instant' : 'smooth' });
        return;
      }
      const reply = content.querySelectorAll('.from-agent');
      const top = reply.length ? reply[reply.length - 1]!.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop : null;
      // With the keys up the talk gives most of its height away: it is carried to its newest line, so the reply being
      // answered is in sight and not scrolled up over the person's own (owner 12-14, the talk was left at its top).
      const to = meeted.current
        ? Math.max(0, el.scrollHeight - el.clientHeight)
        : followTo({ scrollTop: el.scrollTop, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight, replyTop: top });
      // While the keys move the talk is carried at once: smoothing it ran the whole history past the eye (recorded 12-12).
      if (to !== null) el.scrollTo({ top: to, behavior: performance.now() < quick.current ? 'instant' : 'smooth' });
    };
    const ro = new ResizeObserver(end);
    ro.observe(content);
    ro.observe(el);
    // Rolled past its top edge, a bubble is cut: a short fade says it is a scroll and not a line broken under the capsule.
    const rolled = (): void => { el.toggleAttribute('data-rolled', el.scrollTop > 2); };
    el.addEventListener('scroll', rolled, { passive: true });
    rolled();
    return () => { ro.disconnect(); el.removeEventListener('scroll', rolled); };
  }, []);
  // Leaning in, a short talk stays at the top; one that would fill more than half the screen goes on to Full by itself.
  useEffect(() => {
    if (state === 'peek' && last && outgrown(linesOf(last, steps), innerWidth, innerHeight)) onState('open');
  }, [state, last?.step, last?.lines?.join('\n')]);
  useEffect(() => {
    if (state !== 'open' || !now?.foldAfter) return;
    const t = setTimeout(() => onState('closed'), now.foldAfter);
    return () => clearTimeout(t);
  }, [state, last?.step, now?.foldAfter]);

  return <div className="curtain" ref={whole} data-state={state} data-full={full ? '' : undefined} data-broad={broad ? '' : undefined} data-first={first ? '' : undefined} data-held={pull ? '' : undefined} aria-hidden={state === 'closed'}
    style={pull ? { '--lift': `${pull.lift}px`, '--grow': `${pull.grow}px` } as CSSProperties : undefined}>
    {/* Closed, its talk is out of reach of the keyboard and screen readers too (audit 2 P2-2): only the way to open it stays. */}
    <div className="curtain-body" ref={body} role="dialog" aria-label={over ?? (last?.step === 'new' ? 'New' : 'Connect your agents')} aria-hidden={state === 'closed' || undefined} inert={state === 'closed' || undefined}>
      <div className="col curtain-top">
        {/* One way to close (owner spec 12-13): the grip, under a thumb. The top keeps only the way back a step. Docked there is no
            thumb and nothing to pull: the way to close is the ✕ at its head (owner 12-22). */}
        {backOf(turns) === 'step' ? <button className="round tap" type="button" aria-label="Back" onClick={onBack}><Back /></button> : <span className="spacer" />}
        {over !== undefined ? <b>{over}</b> : last?.step === 'new' ? <b>New</b> : docked && last?.step === 'home' ? <b>{chromeWords(ko).ask}</b> : <img src="/wordmark.png" alt="" width="42" height="18" />}
        {docked ? <button className="round tap" type="button" data-sound="none" aria-label="Close" onClick={() => onState('closed')}><Close /></button> : <span className="spacer" />}
      </div>
      <div className="talk col" ref={talk} tabIndex={-1}><div className="talk-in" ref={inner}>
        {/* Leaning in, it shows only the first words of where the talk stands. */}
        {state === 'peek' && last
          ? <Said lines={linesOf(last, steps).slice(0, 1)} />
          : turns.map((t, i) => {
            const end = i === turns.length - 1;
            // A turn being made keeps its place when it is done, so its photos stay laid.
            return <Fragment key={i + t.step}><Said lines={end ? said.slice(0, told) : linesOf(t, steps)} answer={t.answer} writing={end && telling} /></Fragment>;
          })}
        {state !== 'peek' && !telling && now?.choices && !last?.answer && !last?.waiting && <div className="choices" data-scope={last?.scope ? '' : undefined}>
          {now.choices.slice(0, 3).map((c) => <button key={c.label} className={'btn tap ' + c.kind} type="button" onClick={() => onAnswer(c)}>{c.icon === 'google' && <GoogleG />}<span>{c.label}</span></button>)}
        </div>}
        {state !== 'peek' && !telling && !last?.answer && now?.body}
      </div></div>
      <button className="grip" type="button" data-sound="none" aria-label="Fold" tabIndex={state === 'open' ? 0 : -1} aria-hidden={state !== 'open'}
        onPointerDown={(e) => { drag.current = e.clientY; hand.current = { y: e.clientY, t: e.timeStamp, v: 0, h: body.current?.offsetHeight ?? innerHeight }; e.currentTarget.setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => { const from = drag.current, k = hand.current; if (from === null || !k) return;
          // The sheet goes with the finger (grip.ts heldOf); the speed is read over the last move.
          const dt = e.timeStamp - k.t; if (dt > 0) k.v = (e.clientY - k.y) / dt; k.y = e.clientY; k.t = e.timeStamp;
          setHeld(e.clientY - from);
          // Pushed up, the page under it comes up with it, so no gap opens between them.
          onBottom(Math.max(0, k.h + Math.min(0, e.clientY - from))); }}
        onPointerUp={(e) => { const from = drag.current, k = hand.current; drag.current = null; hand.current = null; setHeld(null); if (from === null) return; const dy = e.clientY - from;
          // Let go, it settles on the nearest rest, carried on by a flick (grip.ts restOf); a tap folds it.
          const rest = restOf(dy, e.timeStamp - (k?.t ?? 0) > 100 ? 0 : k?.v ?? 0, k?.h ?? innerHeight, full);
          if (rest === 'closed') onState('closed'); else { setFull(rest === 'full'); onBottom(body.current?.offsetHeight ?? 0); } }}
        onPointerCancel={() => { drag.current = null; hand.current = null; setHeld(null); onBottom(body.current?.offsetHeight ?? 0); }}
        onClick={(e) => { if (e.detail === 0) onState('closed'); }}><i />{last?.step !== 'new' && <span className="hint"><McpLogo size={16} />{chromeWords(ko).hint}</span>}</button>
    </div>
    <svg className="canopy" viewBox="0 0 390 28" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H390V4C390 18 300 28 195 28C90 28 0 18 0 4Z" /></svg>
    {state === 'peek' && <button className="peek-hit" type="button" data-sound="none" aria-label="Open" onClick={() => onState('open')} />}
  </div>;
}

/** A moment of writing before the first line, and between one line and the next. */
const FIRST = 520, BETWEEN = 640;

/** One turn: the curtain's lines as a group of bubbles on the left, then the person's answer, on the right. */
function Said({ lines, answer, writing }: { lines: string[]; answer?: string; writing?: boolean }): JSX.Element {
  return <>
    {(lines.length > 0 || writing) && <div className="from-agent">
      {lines.map((l, i) => <div key={i} className="say"><Markdown text={l} /></div>)}
      {writing && <p className="say typing" aria-label="Writing"><Brolly /></p>}
    </div>}
    {answer && <div className="from-me"><p className="say me">{answer}</p></div>}
  </>;
}
