import { useEffect, useLayoutEffect, useRef, useState, type JSX } from 'react';
import type { Attachment } from './api.js';
import { Composer } from './Composer.js';
import { Back, Clip, GoogleG } from './icons.js';

export type CurtainState = 'closed' | 'peek' | 'open';

/** A choice the agent offers: a step to go to, an address to open, or folding the curtain. */
export interface Choice { label: string; kind: 'solid' | 'quiet'; icon?: 'google'; go?: string; href?: string; fold?: boolean; /** Said back to the agent as the person's line. */ say?: boolean; /** A store's address to make its tiffin from. */ make?: string }
/** One step of the talk: what the agent says on reaching it, and what can be answered. */
export interface Step { lines: string[]; choices?: Choice[]; body?: JSX.Element; ask?: string; foldAfter?: number }
/** The talk so far: each step reached, with the answer given to it. A step of free talk carries its own lines. */
export interface Turn { step: string; answer?: string; shown?: Shown[]; lines?: string[]; waiting?: boolean; pics?: string[]; /** The answer was tapped from an offer. */ tapped?: boolean; /** What the agent offered with its own lines. */ choices?: Choice[] }
/** What the person sent along with an answer, as it shows in the talk. */
export interface Shown { url: string; type: string; name: string }
export const linesOf = (t: Turn, steps: Record<string, Step>): string[] => t.lines ?? steps[t.step]?.lines ?? [];

/**
 * The curtain, an umbrella: it drops and spreads at once, its canopy edge flattening as it opens (styles.css). It is
 * as tall as the talk in it, up to most of the screen; its own height is measured and handed up, so the scene below
 * is pushed to exactly its edge and moves on as the talk grows. A way back is always at its top left: one step of
 * the talk back, or, at the first step, the curtain folds.
 */
export function Curtain({ state, steps, turns, onState, onAnswer, onBack, onBottom, onApps, onRefuse }: {
  state: CurtainState; steps: Record<string, Step>; turns: Turn[];
  onState: (s: CurtainState) => void; onAnswer: (c: Choice | string, files?: Attachment[]) => void; onBack: () => void; onBottom: (px: number) => void;
  onApps: () => void; onRefuse: (why: 'file' | 'mic') => void;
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
    if (!(reached || replied) || state === 'closed' || matchMedia('(prefers-reduced-motion: reduce)').matches) { setTold(Infinity); return; }
    let k = replied ? 1 : 0;
    setTold(k);
    if (k >= said.length) return;
    let t = 0;
    const next = (): void => { k += 1; setTold(k); if (k < said.length) t = window.setTimeout(next, BETWEEN); };
    t = window.setTimeout(next, replied ? BETWEEN : FIRST);
    return () => clearTimeout(t);
  }, [turns.length, last?.step, last?.waiting]);
  const telling = told < said.length;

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
          : turns.map((t, i) => {
            const end = i === turns.length - 1;
            // A turn being made keeps its place when it is done, so its photos stay laid.
            return <Said key={i + (t.pics ? 'pics' : t.step)} lines={end ? said.slice(0, told) : linesOf(t, steps)} answer={t.answer} shown={t.shown} pics={t.pics} writing={end && (Boolean(t.waiting) || telling)} />;
          })}
        {state !== 'peek' && !telling && now?.choices && !last?.answer && !last?.waiting && <div className="choices">
          {now.choices.map((c) => <button key={c.label} className={'btn tap ' + c.kind} type="button" onClick={() => onAnswer(c)}>{c.icon === 'google' && <GoogleG />}{c.label}</button>)}
        </div>}
        {state !== 'peek' && !telling && !last?.answer && now?.body}
      </div></div>
      {state === 'open' && now?.ask && !last?.answer && <Composer placeholder={now.ask} busy={Boolean(last?.waiting)} onSend={(text, files) => onAnswer(text, files)} onApps={onApps} onRefuse={onRefuse} />}
      <button className="grip" type="button" aria-label="Fold" tabIndex={state === 'open' ? 0 : -1} aria-hidden={state !== 'open'} onClick={() => onState('closed')}><i /></button>
    </div>
    <svg className="canopy" viewBox="0 0 390 28" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H390Q195 56 0 0Z" /></svg>
    {state === 'peek' && <button className="peek-hit" type="button" aria-label="Open" onClick={() => onState('open')} />}
  </div>;
}

/**
 * A store's photos as they are read, laid four to a row, each row the other way from the last, as a piece is knitted.
 * A photo takes its place only once it has loaded, in the order they load, so nothing ever stands empty.
 */
const ROW = 4;
function Loom({ pics }: { pics: string[] }): JSX.Element {
  const [laid, setLaid] = useState<string[]>([]);
  return <div className={'loom' + (laid.length ? ' on' : '')}>{pics.slice(0, 12).map((u) => {
    const k = laid.indexOf(u), r = Math.floor(k / ROW), c = k % ROW;
    return <img key={u} src={u} alt="" className={k < 0 ? 'wait' : 'in'} style={k < 0 ? undefined : { gridRow: r + 1, gridColumn: (r % 2 ? ROW - 1 - c : c) + 1 }}
      onLoad={() => setLaid((l) => (l.includes(u) ? l : [...l, u]))} />;
  })}</div>;
}

/** A moment of writing before the first line, and between one line and the next. */
const FIRST = 520, BETWEEN = 640;

/** One turn: the agent's lines as a group of bubbles on the left, then what the person sent, on the right. */
function Said({ lines, answer, shown, pics, writing }: { lines: string[]; answer?: string; shown?: Shown[]; pics?: string[]; writing?: boolean }): JSX.Element {
  return <>
    {(lines.length > 0 || writing || pics?.length) && <div className="from-agent">
      {pics?.length ? <Loom pics={pics} /> : null}
      {lines.map((l, i) => <p key={i} className="say">{l}</p>)}
      {writing && <p className="say typing" aria-label="Writing"><i /><i /><i /></p>}
    </div>}
    {(answer || shown?.length) && <div className="from-me">
      {shown?.length ? <div className="shown">{shown.map((f) => (f.type === 'application/pdf' || f.type === 'text/html')
        ? <span key={f.url} className="doc"><Clip /><span>{f.name}</span></span>
        : <img key={f.url} src={f.url} alt={f.name} />)}</div> : null}
      {answer && <p className="say me">{answer}</p>}
    </div>}
  </>;
}
