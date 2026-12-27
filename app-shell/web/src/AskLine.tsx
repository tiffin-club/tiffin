import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import { calledIn, lookSays, offers, passTo, pinsOf, SCREENS, turnOf, wayOf, type Ai, type Mate } from './ais.js';
import { Face, Who } from './AskTalk.js';
import { besideLine, isOpen, lineOf, standOf, type Ask, type AsksOn, type Kept, type Look, type Second } from './asking.js';
import { listen, whole, type Hearing, type Miss, type Words } from './hearing.js';
import { inkOn } from './badge.js';
import { Beside, Check, Close, Halt, Screen, Up, Voice } from './icons.js';
import { WAVES, wavesOf } from './row.js';
import { Clock, useVivid, Waves } from './Waves.js';
import { Choose, UP, useHeld } from './Door.js';
import { KEYBOARD_MIN, lift } from './keyboard.js';
import { nameOf } from './madeby.js';
import { leaves, takesPlace } from './onebody.js';
import { backCloses } from './opener.js';
import { OnIt, Seconds } from './Second.js';
import { api } from './api.js';

/*
 * What a person says to the work that plays, in one line at its foot (ais.ts). At rest the line is only the mark of the AI the next words
 * go to; the work called back, it has the width of the screen; pressed, it is written in where it stands, with the work playing on over it.
 * What was said and what came of it stand in that same line: there is never a second one over the work. Said out loud (hearing.ts), the words
 * are written in it as they are heard, and go once the person has gone quiet.
 */

/** What came of an ask and what was, one press apart. */
export interface Flip { /** The ask, or the change that waits for their word. */ of: string; was: boolean; go: () => void; /** The page as it was, where there is a picture of it, and the AI it was in the hands of. */ picture?: string; hand?: string | null | undefined }
/** How long a yes is seen to have gone through. */
export const KEPT_MS = 1600;

/** What the line asks for. Their own page is changed; someone else's comes to a spin-off of theirs. */
const asksFor = (own: boolean, who: string | null): string => (own ? (who ? `Change it with ${who}` : 'Change it') : who ? `Your spin-off, with ${who}` : 'Change it, as your spin-off');
/** Whole, or, where there is no room, without the name: the mark beside it says whose turn it is. */
const roomFor = (el: HTMLTextAreaElement, says: string, short: string): string => { const c = document.createElement('canvas').getContext('2d'); if (!c) return says; c.font = getComputedStyle(el).font; return c.measureText(says).width <= el.clientWidth - 6 ? says : short; };
/** tiffin's look at their page, screen by screen: a broken outline until it has been played there, full once it plays, with a mark where something was found. It only tells: nothing waits for it that did not before. */
const Looked = ({ look }: { look: Look }): JSX.Element => <i className="ask-look" role="img" aria-label={lookSays(look)}>{SCREENS.map((s) => <i key={s} data-has={look.on[s]}><Screen kind={s} /></i>)}</i>;
/** The look, where nothing else is said in the line: while it is on, a moment once it is in, and for as long as the page did not pass. */
function useLook(look: Look | null): Look | null {
  const was = useRef(look?.is), [fresh, setFresh] = useState(false);
  useEffect(() => { const came = was.current === 'waiting' && look?.is === 'passed'; was.current = look?.is; setFresh(came); if (!came) return; const t = setTimeout(() => setFresh(false), 2 * KEPT_MS); return () => clearTimeout(t); }, [look?.is]);
  return look && (look.is === 'waiting' || look.is === 'failed' || fresh || (look.is === 'passed' && was.current === 'waiting')) ? look : null;
}

/**
 * The line before it is written in. Nothing said, it is the AI the next words go to and what they would do; something said, it is how that
 * stands: whose it is, the words, and the one thing to do about it. What was is a picture of it, one press from what came and back. A change
 * of their own page that they alone see yet has their yes in it: Keep. An AI that nothing reaches by itself is opened from it with their words.
 */
export function AskBar({ on, ais, to, own, wide, news, flip, onSay, onSpeak, onShow, onKeep, onConnect, onCopied }: {
  on: AsksOn; /** Their AIs, once read; none where there is nobody to say it to from here. */ ais: readonly Ai[] | null; /** Whom the next words go to. */ to: string | null; own: boolean; /** The work stands back: there is room for the whole of it. */ wide: boolean;
  news: ReadonlySet<string>; flip: Flip | null; /** Writes in it; `words`: said before, to be said once more. */ onSay: (words?: string) => void; /** Hears them, where this place can. */ onSpeak?: (() => void) | undefined; onShow: (a: Ask) => void; /** Whether it is up for everyone now. */ onKeep: (k: Kept) => Promise<boolean>; onConnect: () => void; onCopied: (app: string) => void;
}): JSX.Element | null {
  const { is, ask: a, held: k, turns, shows } = turnOf(on, news, flip), [kept, setKept] = useState(false), [blank, setBlank] = useState<string | null>(null), rest = useLook(on.look ?? null);
  useEffect(() => { if (!kept) return; const t = setTimeout(() => setKept(false), KEPT_MS); return () => clearTimeout(t); }, [kept]);
  if (kept) return <div className="ask-bar" data-is="kept"><p role="status"><i className="ask-yes"><Check /></i><span>Kept</span></p></div>;
  if (is === 'idle') {
    // With nothing said there is nothing over the work: what may be said to it is a mark of its own (over.ts).
    if (!ais || !wide) return null;
    const who = to && nameOf(to), ai = ais.find((x) => x.name === to), says = rest ? 'Change it' : asksFor(own, who), noticed = ais.flatMap((x) => x.noticed ?? []);
    return <div className="ask-bar" data-is="idle"><button className="ask-on tap" type="button" aria-label={[asksFor(own, who), ...noticed.map(pinSays), ...(rest ? [lookSays(rest)] : [])].join('. ')} title={who ? `Change it with ${who}` : undefined} onClick={() => onSay()}>
      {to && <i className="ask-mark" data-hears={ai?.hears ? '' : undefined} data-noticed={noticed.length ? '' : undefined}><Face app={to} /></i>}<span>{says}</span>{rest && <Looked look={rest} />}</button>
      {onSpeak && <button className="ask-way tap" type="button" aria-label="Speak" onClick={onSpeak}><i><Voice /></i></button>}</div>;
  }
  const way = a && !a.by ? wayOf(a, ais ?? []) : null, app = a?.app ?? a?.told?.app ?? a?.for ?? (a ? undefined : k?.app), was = turns && flip!.was, unseen = was && a?.by && !a.seen;
  const has = a && isOpen(a) ? standOf(a, ais) : undefined, pictured = turns && !unseen && flip!.picture && blank !== flip!.picture;
  return <div className="ask-bar" data-is={is}>
    {pictured && <button className="ask-was tap" type="button" aria-label={was ? 'After' : 'Before'} aria-pressed={was} onClick={flip!.go}><i><img src={flip!.picture} alt="" onError={() => setBlank(flip!.picture!)} /></i>{flip!.hand && <Face app={flip!.hand} />}</button>}
    <button className="ask-on tap" type="button" onClick={() => onSay(is === 'failed' && !a?.by ? a!.words : undefined)}>
      {a?.with && isOpen(a) && <i className="ask-with" style={{ background: a.with.color }} title={a.with.title}>{a.with.cover && <img src={a.with.cover} alt="" />}</i>}
      {a?.by ? <Who {...a.by} /> : app ? !pictured && <i className="ask-mark" data-has={has}><Face app={app} /></i> : is === 'beside' ? <Who {...on.beside[0]!} /> : null}
      <i className="ask-words">
        <span role="status">{was && !unseen ? 'Before' : a ? (a.by ? `${a.by.name}: ` : '') + lineOf(a, ais) : k ? k.said ?? 'Changed' : besideLine(on.beside)}</span>
        {on.look && !was && (k || (a?.state === 'done' && !a.by)) && <Looked look={on.look} />}
      </i>
    </button>
    {turns && !pictured && <button className="ask-way tap" type="button" onClick={flip!.go}>{unseen ? 'Play' : was ? 'After' : 'Before'}</button>}
    {way && (way.open ? <a className="ask-way tap" href={way.open} target="_blank" rel="noopener" aria-label={`Open ${nameOf(way.name)}`} onClick={() => { if (way.copy) void navigator.clipboard?.writeText(way.copy).then(() => onCopied(nameOf(way.name)), () => undefined); }}>Open</a>
      : <button className="ask-way tap" type="button" aria-label={`Copy for ${nameOf(way.name)}`} title={`Copy for ${nameOf(way.name)}`} onClick={() => void navigator.clipboard?.writeText(way.copy!).then(() => onCopied(nameOf(way.name)), () => undefined)}>Copy</button>)}
    {a?.state === 'waiting' && ais?.length === 0 && <button className="ask-way tap" type="button" aria-label="Connect your AI" onClick={onConnect}>Connect</button>}
    {/* Of what is on the stage: beside the page as it was, a yes would read as said to that. */}
    {k && !was && <button className="ask-way ask-keep tap" type="button" onClick={() => void onKeep(k).then(setKept)}>Keep</button>}
    {shows && <button className="ask-way tap" type="button" onClick={() => onShow(a!)}>Show {a!.to!.name}</button>}
  </div>;
}

/** What one noticed, for whoever hears it. */
const pinSays = (n: { app: string; words: string }): string => `${nameOf(n.app)} noticed: ${n.words}`;
/**
 * What their AIs noticed, on the work itself while it is set back: each by its mark, at the point it was seen. A press on one names that AI
 * and brings the line with its words in it, theirs to change; nothing is said, and nothing made, by the pin. `held`: the line is up, to
 * this one: its pin alone stays, to show what the words are about.
 */
export function Pins({ ais, held, onPick }: { ais: readonly Ai[]; held?: string | null; onPick: (app: string, words: string) => void }): JSX.Element {
  const box = useRef<HTMLDivElement>(null), [stage, setStage] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    // Its own size, whatever it is drawn at: it goes back with the work, and its pins stay a finger's.
    const el = box.current!, at = (): void => setStage({ w: el.offsetWidth, h: el.offsetHeight }), seen = new ResizeObserver(at);
    seen.observe(el); at();
    return () => seen.disconnect();
  }, []);
  return <div className="pins" ref={box}>{stage && pinsOf(ais, stage).map((p) => (held === undefined || held === p.app) && <button key={p.app} className="pin tap" type="button" style={{ left: p.x, top: p.y }} title={p.words} aria-label={pinSays(p)} tabIndex={held === undefined ? 0 : -1} onClick={() => onPick(p.app, p.words)}><i><Face app={p.app} /></i></button>)}</div>;
}

/** How high the field is, and how high its words may stand on the screen, in px: six lines, then they roll. */
const LINE = 56, LINES = 204;
/** The most that is said at once. */
const MOST = 4000;
/** What was begun and not said, by work: closed and opened again, it is there. */
const drafts = new Map<string, string>(), brought = new Map<string, Second>();

/**
 * The field, over the work, which keeps the whole screen and plays on: the AI the words go to, by its face, the words, and the way to send
 * them. It never grows: a line of words stands in it, and more than that, or whatever is heard, stands large on the screen itself, over the
 * work's own colour as it comes up from the foot. A press on the face opens all of theirs (Door.tsx), and so does "@" in the words, with how
 * a name begins. Over it is what can be said in one press. A press on the work puts it away.
 */
export function AskLine({ page, title, color: stands, cover, own, on, ais, mates, to, words, hears, speak, held, bare = false, onMiss, pageKey, seen, bring, onTo, onSay, onPass, onPutAway, onUndo, onConnect, onClose }: {
  page: string; title: string; /** What its page stands on, and its picture, where it has one. */ color: string; cover?: string | undefined; /** Their own page: it is changed; someone else's comes to a spin-off of theirs. */ own: boolean; on: AsksOn | null; ais: readonly Ai[]; /** The same, with what each is at; none where nobody is signed in. */ mates: readonly Mate[] | null; to: string | null; /** Said before, and to be said again. */ words?: string; /** This place can hear them. */ hears: boolean; /** Opened to speak: it hears at once. */ speak?: boolean | undefined; /** By a finger that is still down, which came down at this height. */ held?: number | undefined; /** Over the room (Room.tsx): what is said there is offered to another of them, and nothing else is. */ bare?: boolean; onMiss: (why: Miss) => void;
  /** The key its link carries. */ pageKey: string | null; /** What they had on the stage before it, the last first; none where nobody is signed in, who has nothing to put with it. */ seen: readonly string[] | null; /** Opened to put another work with it. */ bring?: boolean | undefined;
  onTo: (to: string) => void; /** Kept, or not. */ onSay: (words: string, to: string | null, second: Second | null) => Promise<boolean>; /** What no AI is on, to this one. */ onPass: (a: Ask, to: string) => Promise<boolean>; /** What this AI noticed, put away. */ onPutAway: (app: string) => void; /** The change that waits for their word, taken back. */ onUndo?: () => void; onConnect: () => void; onClose: () => void;
}): JSX.Element {
  const [text, setText] = useState(() => words ?? drafts.get(page) ?? ''), [sending, setSending] = useState(false), foot = useRef<HTMLFormElement>(null), field = useRef<HTMLTextAreaElement>(null), body = useRef<HTMLDivElement>(null), going = useRef(false);
  // It grows out of the bar, and the bar is what becomes of it.
  useLayoutEffect(() => { const el = body.current, on = foot.current!.dataset; on.one = ''; if (!takesPlace(el)) delete on.one; return () => leaves(el, going.current); }, []);
  // Words that were put there and not touched are nobody's draft.
  const given = useRef(words); useEffect(() => { if (text.trim() && text !== given.current) drafts.set(page, text); else drafts.delete(page); }, [text, page]);
  // On the keys, as the comments' field stands (keyboard.ts lift). Where the window itself shrinks to them (a Home Screen app), the work
  // keeps the height it had, under them: it is not laid out anew for a line that is written over it, nor as the keys go.
  useEffect(() => {
    const vv = window.visualViewport, el = foot.current, scene = document.querySelector<HTMLElement>('.scene'); if (!vv || !el) return;
    let calm = Math.max(innerHeight, vv.height), wide = innerWidth;
    const hold = (): boolean => { const keys = innerWidth === wide && calm - innerHeight >= KEYBOARD_MIN; if (scene) scene.style.height = keys ? calm + 'px' : ''; return keys; };
    const follow = (): void => {
      const typing = document.activeElement === field.current; if (innerWidth !== wide) { wide = innerWidth; calm = 0; }
      if (!typing || !calm) calm = Math.max(calm, innerHeight, vv.height);
      const l = lift({ calm, inner: innerHeight, vvHeight: vv.height, vvTop: vv.offsetTop, typing });
      el.style.bottom = l ? l.bottom + 8 + 'px' : ''; hold(); document.querySelector<HTMLElement>('.room')?.style.setProperty('--foot', el.style.bottom);
    };
    const free = (): void => { if (!hold()) removeEventListener('resize', free); };
    follow(); vv.addEventListener('resize', follow); vv.addEventListener('scroll', follow); addEventListener('resize', follow);
    return () => { vv.removeEventListener('resize', follow); vv.removeEventListener('scroll', follow); removeEventListener('resize', follow); addEventListener('resize', free); free(); document.querySelector<HTMLElement>('.room')?.style.removeProperty('--foot'); };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !e.isComposing) { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true);
  }, [onClose]);
  useEffect(() => backCloses(onClose), [onClose]);
  /** One called by its name: the next words go to it, and its name is no part of them. */
  const called = calledIn(text, ais), [at, setAt] = useState(0), [choosing, setChoosing] = useState(false), turnTo = (name: string, rest: string): void => { setText(rest); setChoosing(false); onTo(name); field.current?.focus({ preventScroll: true }); };
  /** Another work put with it, those that can be, and whether they are in sight. */
  const [second, setSecond] = useState(() => brought.get(page) ?? null), [others, setOthers] = useState<Second[] | null>(null), [row, setRow] = useState(Boolean(bring)), from = useRef<DOMRect | null>(null);
  useEffect(() => { if (seen) void api.seconds(page, pageKey, seen).then(setOthers); }, [page]);
  const put = (s: Second | null, at: DOMRect | null = null): void => { from.current = at; if (s) brought.set(page, s); else brought.delete(page); setSecond(s); setRow(false); };
  const say = async (w: string): Promise<void> => {
    if ((!w.trim() && !second) || sending) return;
    setSending(true); going.current = true; const ok = await onSay(w.trim(), to, second); setSending(false); going.current = false;
    if (ok) { brought.delete(page); if (drafts.get(page)?.trim() === w.trim()) drafts.delete(page); }
  };
  /** What is being heard now. */
  const [heard, setHeard] = useState<Words | null>(null), ear = useRef<Hearing | null>(null), waves = useRef<SVGPathElement>(null), levels = useRef<number[]>([]);
  const after = (more: string): string => [text.trim(), more.trim()].filter(Boolean).join(' ').slice(0, MOST);
  /** Theirs to write on, with what was heard so far. */
  const write = (): void => { if (!ear.current) return; ear.current.cancel(); ear.current = null; setText(after(whole(heard!))); setHeard(null); };
  /** They have said it: it goes. False where there was nothing. */
  const said = async (): Promise<boolean> => { const e = ear.current; if (!e) return true; ear.current = null; setSending(true); const w = after(await e.stop()); setText(w); setHeard(null); setSending(false); void say(w); return Boolean(w); };
  /** Spoken for as long as a finger is down: let go, and it goes; let go further up, and it is taken back. */
  const [hold, setHold] = useState<'goes' | 'back' | null>(held === undefined ? null : 'goes'), from0 = useRef(held ?? 0);
  const now = useRef({ write, said, hold }); now.current = { write, said, hold };
  useEffect(() => {
    if (!hold) return;
    const move = (e: PointerEvent): void => setHold(from0.current - e.clientY > UP ? 'back' : 'goes');
    // Nothing had been said: the work is as it was.
    const up = async (): Promise<void> => { const back = now.current.hold === 'back', e = ear.current; setHold(null); if (!e) return; if (back) { ear.current = null; e.cancel(); setHeard(null); if (!text.trim()) onClose(); } else if (!(await now.current.said())) onClose(); };
    // The phone took the finger for something of its own, as its question about the microphone: it goes on hearing, with no hand to it.
    const lost = (): void => setHold(null), still = (e: Event): void => e.preventDefault();
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', lost); addEventListener('contextmenu', still);
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', lost); removeEventListener('contextmenu', still); };
  }, [Boolean(hold)]);
  const hear = (): void => {
    if (ear.current) return;
    // The keys go: the work is in sight while they speak.
    field.current?.blur(); levels.current = []; setHeard({ said: '', soon: '' });
    ear.current = listen({ onWords: setHeard, onLevel: (v) => { foot.current?.style.setProperty('--level', v.toFixed(2)); levels.current = [...levels.current, v].slice(-WAVES); waves.current?.setAttribute('d', wavesOf(levels.current)); }, onRest: () => { if (!now.current.hold) void now.current.said(); }, onEnd: () => now.current.write(), onMiss: (why) => { now.current.write(); onMiss(why); } });
  };
  useEffect(() => { if (speak && hears) hear(); return () => ear.current?.cancel(); }, []);
  // More than a line of them leaves the field for the screen, and is back in it once it is well under a line again. The last lines are the ones in sight.
  const color = useVivid(cover, stands), [large, setLarge] = useState(false), left = useRef(0), full = large || Boolean(heard);
  useLayoutEffect(() => {
    const el = field.current; if (!el || heard) return; el.style.height = '';
    if (large ? text.length < left.current * .6 : el.scrollHeight > LINE) { left.current = text.length; setLarge(!large); return; }
    if (large) el.style.height = Math.min(el.scrollHeight, LINES) + 'px';
  }, [text, heard, large]);
  useLayoutEffect(() => { const el = foot.current!.querySelector('.saying-said'); if (el) el.scrollTop = el.scrollHeight; }, [heard]);
  useLayoutEffect(() => { const el = field.current; if (el && !text && !second && !heard) el.placeholder = roomFor(el, asksFor(own, to && nameOf(to)), own ? 'Change it' : 'Your spin-off'); });
  // With no keys up, the field too is held to speak. With them up a held finger is the phone's own: paste, select, copy.
  const press = useHeld(hears && !heard ? (y) => { if (document.activeElement === field.current) return; from0.current = y; setHold('goes'); hear(); } : undefined);
  // With another work on it, what is said is of the two: what was offered for the one alone waits until it is off again.
  const ai = ais.find((a) => a.name === to), who = to && nameOf(to), pass = second ? null : passTo(on, to), undo = second ? undefined : onUndo, noticed = second ? undefined : ai?.noticed, chips = second ? [] : offers(on, ai, text.trim()), pairs = !heard && !second && !text.trim() && Boolean(others?.length);
  return <div className="saying" role="dialog" aria-label={`Change ${title}`} data-full={full ? '' : undefined} data-ink={inkOn(color) === '#fff' ? 'light' : 'dark'} style={{ '--work': color, '--ink': inkOn(color) } as CSSProperties}>
    <button className="saying-out" type="button" tabIndex={-1} aria-hidden="true" onClick={onClose} />
    <form ref={foot} className="saying-foot" data-hearing={heard ? '' : undefined} data-hold={hold ?? undefined} data-to={to ? '' : undefined} onSubmit={(e) => { e.preventDefault(); if (called) turnTo(called.ais[at]!.name, called.rest); else void say(text); }}>
      <div className="saying-fog" aria-hidden="true"><i /><i /><i /><b /><u /></div>
      {second && <OnIt key={second.page} s={second} from={from.current} goes={sending} onOff={() => put(null)} />}
      {row && others?.length ? <Seconds list={others} onPick={put} /> : mates && (choosing || called) ? <Choose mates={mates} to={to} called={called && { names: called.ais.map((a) => a.name), at }} onPick={(name) => turnTo(name, called ? called.rest : text)} onConnect={onConnect} />
        : !heard && (bare ? pass : pass || undo || noticed || chips.length > 0 || pairs) && <div className="saying-more">
        {pass && to && <button className="saying-chip tap" type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => void onPass(pass, to)}><span>Give it “{pass.words}”</span></button>}
        {!bare && <>{undo && <button className="saying-chip tap" type="button" onMouseDown={(e) => e.preventDefault()} onClick={undo}><span>Undo the change</span></button>}
        {chips.map((w) => <button key={w} className="saying-chip tap" type="button" data-noticed={w === noticed?.words ? '' : undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => void say(w)}><span>{w}</span></button>)}
        {noticed && <button className="saying-chip tap" type="button" aria-label={`Hide what ${who} noticed`} onMouseDown={(e) => e.preventDefault()} onClick={() => { if (text.trim() === noticed.words) setText(''); onPutAway(noticed.app); }}><span>Hide</span></button>}
        {pairs && <button className="saying-chip saying-with tap" type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setRow(true)}><span><Beside />Put another work with it</span></button>}</>}
      </div>}
      {heard && <p className="saying-said" role="status" data-none={after(whole(heard)) ? undefined : ''} onClick={() => field.current?.focus({ preventScroll: true })}>{after(whole(heard)) ? <>{after(heard.said)} <span>{heard.soon}</span></> : 'Listening'}</p>}
      <textarea ref={field} rows={1} value={text} maxLength={MOST} onFocus={write}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            const step = called ? { ArrowDown: 1, ArrowUp: -1 }[e.key] : undefined;
            if (step) { e.preventDefault(); setAt((at + step + called!.ais.length) % called!.ais.length); } else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); foot.current!.requestSubmit(); }
          }}
          onChange={(e) => { setAt(0); setChoosing(false); setRow(false); const next = e.target.value, by = calledIn(next, ais); if (by?.sure) turnTo(by.ais[0]!.name, by.rest); else setText(next); }} placeholder={second ? 'Put them together' : asksFor(own, who)} aria-label={`Say what to change in ${title}${own ? '' : ', as your own spin-off'}${who ? `, to ${who}` : ''}`} enterKeyHint="send" autoComplete="off" />
      {hold && <p className="saying-hint">{hold === 'back' ? 'Let go to cancel' : 'Let go to send · Slide up to cancel'}</p>}
      <div className="saying-line">
        <button className="saying-close tap" type="button" aria-label="Back to the work" onClick={onClose}><i><Close /></i></button>
        <div ref={body} className="saying-field" onPointerDown={press.onPointerDown} onClickCapture={press.onClickCapture} onClick={(e) => { if (!(e.target as Element).closest('button')) field.current?.focus({ preventScroll: true }); }}>
          {to && <button key={to} className="saying-to tap" type="button" aria-label={`To ${who}. Choose another`} title={`To ${who}`} aria-expanded={choosing} onMouseDown={(e) => e.preventDefault()} onClick={() => { setRow(false); setChoosing(!choosing); }}><Face app={to} /></button>}
          {heard ? <><Waves path={waves} /><Clock /></> : <span>{large && who}</span>}
          {heard ? <button key="ear" className="tap" type="button" data-rests={heard.said && !heard.soon && !hold ? '' : undefined} aria-label={whole(heard) ? 'Send' : 'Stop listening'} disabled={sending} onClick={() => { if (whole(heard)) void said(); else write(); }}><i>{whole(heard) ? <Up /> : <Halt />}</i></button>
            : text.trim() ? <button key="send" className="tap" type="submit" aria-label="Send" disabled={sending} onMouseDown={(e) => e.preventDefault()}><i><Up /></i></button>
            : <>{hears && <button key="mic" className="tap" type="button" aria-label="Speak" onMouseDown={(e) => e.preventDefault()} onClick={hear}><i><Voice /></i></button>}
              {second && <button key="put" className="tap" type="submit" aria-label="Put them together" disabled={sending} onMouseDown={(e) => e.preventDefault()}><i><Up /></i></button>}</>}</div>
      </div>
    </form>
  </div>;
}
