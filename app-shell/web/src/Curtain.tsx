import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import type { Attachment, MakeAsk, MakingStep, Meanwhile } from './api.js';
import { Brolly } from './Brolly.js';
import { Composer } from './Composer.js';
import { Back, Canopy, Clip, GoogleG } from './icons.js';
import { Island } from './Island.js';
import { Markdown } from './Words.js';
import { costLine, doingOf, gateOf, uncheckedOf } from './doing.js';
import { cardWords } from './makeWords.js';
import { backOf } from './talked.js';
import { badgeOf, inkOn } from './badge.js';
import { BADGES, badgeLabel } from './hello.js';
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
export function Curtain({ state, steps, turns, onState, onAnswer, onBack, onBottom, onApps, onRefuse, onOpen, onStop, onAgain, focus, docked, picked, tint, onSwipe, tiffins, onPick, onFresh, ko = false, first = false }: {
  /** The talk is Korean: the curtain's own words are too. */ ko?: boolean;
  /** The first visit on this device: open, its grip says what to tell it (no lean-in shows it on a phone: peek.ts). */ first?: boolean;
  state: CurtainState; focus?: boolean; /** The colour of the tiffin the talk stands in (none: Home, neutral). */ tint?: string | null; /** A swipe across the open sheet: to the tiffin beside (1: next, -1: before). */ onSwipe?: (step: 1 | -1) => void; /** The tiffin picked on Mine (spec 12-11): the curtain's top always shows it. */ picked?: string | null; /** Mine's tiffins, for the island's reel (spec 12-13): a pick turns Mine, a new one starts the talk for it. */ tiffins?: string[]; onPick?: (tiffin: string) => void; onFresh?: () => void; /** A panel beside the stage: folded, its lip stays hanging in the column and is the way in. */ docked?: boolean; steps: Record<string, Step>; turns: Turn[];
  onState: (s: CurtainState) => void; onAnswer: (c: Choice | string, files?: Attachment[]) => void; onBack: () => void; onBottom: (px: number) => void;
  onApps: () => void; onRefuse: (why: 'file' | { html: number }) => void; onOpen: (page: string) => void; onStop: (run: string) => void; onAgain: (making: Making) => void;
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

  return <div className="curtain" ref={whole} data-state={state} data-full={full ? '' : undefined} data-first={first ? '' : undefined} data-held={pull ? '' : undefined} aria-hidden={state === 'closed' && !docked}
    style={pull ? { '--lift': `${pull.lift}px`, '--grow': `${pull.grow}px` } as CSSProperties : undefined}>
    <div className="curtain-body" ref={body} role="dialog" aria-label="Your tiffin agent" data-tint={tint ? '' : undefined} style={tint ? { '--sheet': tint, '--ink-on': inkOn(tint) } as CSSProperties : undefined}
      onPointerDown={(e) => { across.current = (e.target as Element).closest('.visual, .leads, input, textarea, .grip, .choices, .island') ? null : [e.clientX, e.clientY]; }}
      onPointerUp={(e) => {
        // Across, not down: a clear sideways swipe on the open sheet moves to the tiffin beside, page and talk together.
        const from = across.current; across.current = null;
        if (!from || state !== 'open') return;
        const dx = e.clientX - from[0], dy = e.clientY - from[1];
        if (Math.abs(dx) > 56 && Math.abs(dx) > 2 * Math.abs(dy)) onSwipe?.(dx < 0 ? 1 : -1);
      }}>
      <div className="col curtain-top">
        {/* One way to close (owner spec 12-13): the grip. The top keeps only the way back a step. */}
        {backOf(turns) === 'step' ? <button className="round tap" type="button" aria-label="Back" onClick={onBack}><Back /></button> : <span className="spacer" />}
        {picked && tiffins && onPick && onFresh ? <Island shown={picked} names={tiffins} ko={ko} onPick={onPick} onFresh={onFresh} />
          : (picked ?? last?.scope) ? <span className="scope" aria-label={(picked ?? last?.scope)!}><b>{badgeOf((picked ?? last?.scope)!)}</b><span>{picked ?? last?.scope}</span></span> : <img src="/wordmark.png" alt="" width="42" height="18" />}
        <span className="spacer" />
      </div>
      <div className="talk col" ref={talk} tabIndex={-1}><div className="talk-in" ref={inner}>
        {/* Leaning in, it shows only the first words of where the talk stands. */}
        {state === 'peek' && last
          ? <Said lines={linesOf(last, steps).slice(0, 1)} />
          : turns.map((t, i) => {
            const end = i === turns.length - 1;
            // A turn being made keeps its place when it is done, so its photos stay laid.
            return <Fragment key={i + (t.pics ? 'pics' : t.step)}>{t.sources?.length ? <Badges of={t.sources} ko={/[가-힣]/.test(linesOf(t, steps).join(' '))} /> : null}<Said lines={end && !t.streamed ? said.slice(0, told) : linesOf(t, steps)} answer={t.answer} shown={t.shown} pics={t.pics} writing={end && ((Boolean(t.waiting) && !(t.streamed && t.lines?.length)) || telling)} doing={end && t.waiting ? t.doing : undefined}
              card={t.making && !(end && telling) ? <MakingCard making={t.making} onOpen={onOpen} onStop={onStop} onAgain={onAgain} ko={ko} /> : t.card && end && !telling ? <>{t.visual && <Visual html={t.visual} done={!t.waiting} />}<StartCard brief={'brief' in t.card ? t.card.brief : t.card.keep.subject} into={'brief' in t.card ? t.card.into : undefined} onAnswer={onAnswer} /></> : t.visual && !(end && telling) ? <Visual html={t.visual} done={!t.waiting} /> : undefined} /></Fragment>;
          })}
        {state !== 'peek' && !telling && now?.choices && !last?.answer && !last?.waiting && <div className="choices" data-scope={last?.scope ? '' : undefined}>
          {now.choices.slice(0, 3).map((c) => <button key={c.label} className={'btn tap ' + c.kind} type="button" onClick={() => onAnswer(c)}>{c.icon === 'google' && <GoogleG />}<span>{c.label}</span></button>)}
        </div>}
        {state !== 'peek' && !telling && !last?.answer && now?.body}
      </div></div>
      {state === 'open' && now?.ask && <Composer focus={focus} placeholder={now.ask === 'Reply...' ? chromeWords(ko).reply : now.ask} busy={Boolean(last?.waiting)} onSend={(text, files) => onAnswer(text, files)} onApps={onApps} onRefuse={onRefuse} hint={said.join(' ')} />}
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
        onClick={(e) => { if (e.detail === 0) onState('closed'); }}><i /><span className="hint"><Canopy size={16} />{docked ? chromeWords(ko).ask : chromeWords(ko).hint}</span></button>
    </div>
    <svg className="canopy" viewBox="0 0 390 28" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H390V4C390 18 300 28 195 28C90 28 0 18 0 4Z" /></svg>
    {(state === 'peek' || (docked && state === 'closed')) && <button className="peek-hit" type="button" data-sound="none" aria-label="Open" onClick={() => onState('open')} />}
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
function Said({ lines, answer, shown, pics, writing, doing, card }: { lines: string[]; answer?: string; shown?: Shown[]; pics?: string[]; writing?: boolean; doing?: string; card?: JSX.Element }): JSX.Element {
  return <>
    {(lines.length > 0 || writing || pics?.length || card) && <div className="from-agent">
      {pics?.length ? <Loom pics={pics} /> : null}
      {lines.map((l, i) => <div key={i} className="say"><Markdown text={l} /></div>)}
      {writing && <p className="say typing" aria-label="Writing"><Brolly />{doing && <span className="doing" key={doing}>{doing}</span>}</p>}
      {card}
    </div>}
    {(answer || shown?.length) && <div className="from-me">
      {shown?.length ? <div className="shown">{shown.map((f) => (f.type === 'application/pdf' || f.type === 'text/html')
        ? <span key={f.url} className="doc"><Clip /><span>{f.name}</span></span>
        : <img key={f.url} src={f.url} alt={f.name} />)}</div> : null}
      {answer && <p className="say me">{answer}</p>}
    </div>}
  </>;
}

/**
 * A visual the agent drew: its own sandboxed frame (/play/visual). It is handed the html as it is written, each new
 * piece once (or all of it again when what came before changed), and told when it is whole, so it draws while the
 * reply is coming. The frame says how tall it is and the card grows to it; a link tapped in it goes to the Player, as a page's does.
 */
const VISUAL_LOW = 64, VISUAL_HIGH = 560;
function Visual({ html, done }: { html: string; done: boolean }): JSX.Element {
  const frame = useRef<HTMLIFrameElement>(null), loaded = useRef(false), sent = useRef(''), closed = useRef(false);
  const [h, setH] = useState(done ? 160 : VISUAL_LOW);
  const give = (): void => {
    const w = frame.current?.contentWindow;
    if (!loaded.current || !w || (closed.current && html === sent.current)) return;
    const fresh = closed.current || !html.startsWith(sent.current), d = fresh ? html : html.slice(sent.current.length);
    if (d || fresh || done) w.postMessage({ tiffin: 'visual', d, ...(fresh ? { fresh: true } : {}), ...(done ? { end: true } : {}) }, '*');
    sent.current = html; closed.current = done;
  };
  useEffect(give, [html, done]);
  useEffect(() => {
    const on = (e: MessageEvent): void => {
      const m = e.data as { tiffin?: unknown; h?: unknown } | null;
      if (!m || e.source !== frame.current?.contentWindow) return;
      // A link tapped in it ({tiffin:'open'}) is the Player's, as from any page's frame: not opened here as well.
      if (m.tiffin === 'visual-size' && typeof m.h === 'number' && m.h > 0) setH(Math.min(VISUAL_HIGH, Math.max(VISUAL_LOW, Math.ceil(m.h))));
    };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, []);
  return <iframe ref={frame} className="visual" src="/play/visual" title="Visual" sandbox="allow-scripts" style={{ height: h }}
    // Closed once whole, the frame loads once more: only its first load starts the handing.
    onLoad={() => { if (loaded.current) return; loaded.current = true; give(); }} />;
}

const clock = (ms: number): string => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const host = (url: string): string => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

/**
 * The making, as one card: the tiffin it goes in and the time it has taken, ticking; under them the last few things
 * the model did (a search, a page read) and what it is doing now. When the page is in, the card is its link.
 */
export function MakingCard({ making, onOpen, onStop, onAgain, ko = false }: { making: Making; onOpen: (page: string) => void; onStop: (run: string) => void; onAgain: (making: Making) => void; /** The talk is Korean: the card's words are too. */ ko?: boolean }): JSX.Element {
  const [now, setNow] = useState(Date.now());
  const going = !making.made && !making.failed;
  // A page not kept says which gates it failed, after why.
  const failedGate = making.failed ? gateOf(making.steps, ko) : null;
  useEffect(() => {
    if (!going) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [going]);
  const m = making.made;
  if (m) {
    const left = uncheckedOf(making.steps, ko);
    const gate = gateOf(making.steps, ko);
    return <a className="making made tap" href={m.link} onClick={(e) => { e.preventDefault(); onOpen(m.id); }}>
      {m.cover ? <img className="swatch" src={m.cover} alt="" /> : <i className="swatch" style={{ background: m.color }} aria-hidden="true" />}
      <span className="made-text"><b>{m.title}</b><span>{making.tiffin?.name}</span><span className="url">{m.link.replace(/^https?:\/\//, '')}</span>{left && <span className="left">{left}</span>}</span>
      {(m.took > 0 || m.cost || gate) && <span className="took">{m.took > 0 && <span className="clock tab">{clock(m.took)}</span>}{costLine(m.cost) && <span className="cost tab">{costLine(m.cost)}</span>}{gate && <span className="gate tab">{gate}</span>}</span>}
    </a>;
  }
  const items = making.steps.filter((x) => x.step === 'item');
  const seen = items.length ? items : making.steps.filter((x) => x.step === 'search' || x.step === 'read').slice(-3);
  const doing = doingOf(making.steps, now, ko), w = cardWords(ko);
  return <>
  <div className="making" role="status" aria-live="polite" data-failed={making.failed ? '' : undefined}>
    <div className="making-top"><b>{making.tiffin ? making.tiffin.name : ' '}</b>{making.tiffin?.fresh && <span className="new">{w.fresh}</span>}<span className="clock tab">{clock(now - making.from)}</span>
      {going && making.run && <button className="stop tap" type="button" aria-label={w.stop} onClick={() => onStop(making.run!)}><i aria-hidden="true" /></button>}</div>
    {making.failed ? <><p className="making-row">{making.failed}{failedGate && <span className="gate tab"> {failedGate}</span>}</p>{making.help && <a className="again tap" href={making.help.href}>{making.help.label}</a>}{making.run && <button className="again tap" type="button" onClick={() => onAgain(making)}>{w.again}</button>}</> : <>
      {seen.map((x, i) => <p key={i} className="making-row">{x.step === 'search' ? <><SearchMark />{x.query}</> : x.step === 'read' || x.step === 'item' ? <><span className="site">{host(x.url)}</span>{x.title}</> : null}</p>)}
      <p className="making-row now"><i aria-hidden="true" />{doing}</p>
    </>}
  </div>
  {!making.failed && making.meanwhile?.map((w) => <a key={w.id} className="making made meanwhile tap" href={`/play/${w.id}`} onClick={(e) => { e.preventDefault(); onOpen(w.id); }}>
    <i className="swatch" style={{ background: w.color }} aria-hidden="true" />
    <span className="made-text"><b>{w.title}</b><span>{w.tiffin}</span></span>
  </a>)}
  </>;
}
const SearchMark = (): JSX.Element => <svg className="mark-s" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L14 14" /></svg>;

/** Where the greeting was read from (spec 12-11): a mark and a word each, as the server named them. */
function Badges({ of, ko }: { of: string[]; ko: boolean }): JSX.Element {
  return <div className="badges">{of.filter((k) => BADGES[k]).map((k) => <span key={k} className="badge"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={BADGES[k]!.d} /></svg>{badgeLabel(k, ko)}</span>)}</div>;
}

/** The one page the agent would make now (spec 12-11): what it holds, and two taps, Hide and Start. */
function StartCard({ brief, into, onAnswer }: { brief: string; into?: string; onAnswer: (c: Choice) => void }): JSX.Element {
  return <div className="start-card">
    <div className="start-what">{into && <small>{into}</small>}<span>{brief}</span></div>
    <div className="start-taps">
      <button className="btn tap quiet" type="button" onClick={() => onAnswer({ label: 'Hide', kind: 'quiet', go: 'card-hide' })}>Hide</button>
      <button className="btn tap solid" type="button" onClick={() => onAnswer({ label: 'Start', kind: 'solid', go: 'card-start' })}>Start</button>
    </div>
  </div>;
}
