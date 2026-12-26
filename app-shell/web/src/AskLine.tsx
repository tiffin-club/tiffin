import { useEffect, useLayoutEffect, useRef, useState, type JSX } from 'react';
import { calledIn, lookSays, offers, passTo, pinsOf, SCREENS, turnOf, wayOf, type Ai } from './ais.js';
import { Face, Who } from './AskTalk.js';
import { besideLine, isOpen, isQuiet, lineOf, type Ask, type AsksOn, type Kept, type Look, type Second } from './asking.js';
import { listen, whole, type Hearing, type Miss, type Words } from './hearing.js';
import { Check, Close, Copy, Mic, Plus, Screen, Up } from './icons.js';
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
const KEPT_MS = 1600;

/** What the line asks for. Their own page is changed; someone else's comes to a spin-off of theirs. */
const asksFor = (own: boolean, who: string | null): string => (own ? (who ? `Change it with ${who}` : 'Change it') : who ? `Your spin-off, with ${who}` : 'Change it, as your spin-off');
/** Whole, or, where there is no room, without the name: the mark beside it says whose turn it is. */
const roomFor = (el: HTMLInputElement, says: string, short: string): string => { const c = document.createElement('canvas').getContext('2d'); if (!c) return says; c.font = getComputedStyle(el).font; return c.measureText(says).width <= el.clientWidth - 6 ? says : short; };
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
export function AskBar({ on, ais, to, own, wide, first, news, flip, onSay, onSpeak, onShow, onKeep, onConnect, onCopied }: {
  on: AsksOn; /** Their AIs, once read; none where there is nobody to say it to from here. */ ais: readonly Ai[] | null; /** Whom the next words go to. */ to: string | null; own: boolean; /** The work stands back: there is room for the whole of it. */ wide: boolean; /** They have said nothing yet. */ first: boolean;
  news: ReadonlySet<string>; flip: Flip | null; /** Writes in it; `words`: said before, to be said once more. */ onSay: (words?: string) => void; /** Hears them, where this place can. */ onSpeak?: (() => void) | undefined; onShow: (a: Ask) => void; /** Whether it is up for everyone now. */ onKeep: (k: Kept) => Promise<boolean>; onConnect: () => void; onCopied: (app: string) => void;
}): JSX.Element | null {
  const { is, ask: a, held: k, turns, shows } = turnOf(on, news, flip), [kept, setKept] = useState(false), [blank, setBlank] = useState<string | null>(null), rest = useLook(on.look ?? null);
  useEffect(() => { if (!kept) return; const t = setTimeout(() => setKept(false), KEPT_MS); return () => clearTimeout(t); }, [kept]);
  if (kept) return <div className="ask-bar" data-is="kept"><p role="status"><i className="ask-yes"><Check /></i><span>Kept</span></p></div>;
  if (is === 'idle') {
    if (!ais) return null;
    const who = to && nameOf(to), ai = ais.find((x) => x.name === to), says = wide ? (rest ? 'Change it' : asksFor(own, who)) : first || !who ? 'Change it' : null, noticed = ais.flatMap((x) => x.noticed ?? []);
    return <div className="ask-bar" data-is="idle"><button className="ask-on tap" type="button" aria-label={[asksFor(own, who), ...noticed.map(pinSays), ...(wide && rest ? [lookSays(rest)] : [])].join('. ')} title={who ? `Change it with ${who}` : undefined} onClick={() => onSay()}>
      {to && <i className="ask-mark" data-hears={ai?.hears ? '' : undefined} data-noticed={noticed.length ? '' : undefined}><Face app={to} /></i>}{says && <span>{says}</span>}{wide && rest && <Looked look={rest} />}</button>
      {wide && onSpeak && <button className="ask-way tap" type="button" aria-label="Speak" onClick={onSpeak}><Mic /></button>}</div>;
  }
  const way = a && !a.by ? wayOf(a, ais ?? []) : null, app = a?.app ?? a?.told?.app ?? a?.for ?? (a ? undefined : k?.app), was = turns && flip!.was, unseen = was && a?.by && !a.seen;
  const has = a?.state === 'waiting' ? 'asked' : a?.state === 'taken' ? (isQuiet(a) ? 'quiet' : 'on') : undefined, pictured = turns && !unseen && flip!.picture && blank !== flip!.picture;
  return <div className="ask-bar" data-is={is}>
    {pictured && <button className="ask-was tap" type="button" aria-label={was ? 'After' : 'Before'} aria-pressed={was} onClick={flip!.go}><i><img src={flip!.picture} alt="" onError={() => setBlank(flip!.picture!)} /></i>{flip!.hand && <Face app={flip!.hand} />}</button>}
    <button className="ask-on tap" type="button" onClick={() => onSay(is === 'failed' && !a?.by ? a!.words : undefined)}>
      {a?.with && isOpen(a) && <i className="ask-with" style={{ background: a.with.color }} title={a.with.title}>{a.with.cover && <img src={a.with.cover} alt="" />}</i>}
      {a?.by ? <Who {...a.by} /> : app ? !pictured && <i className="ask-mark" data-has={has}><Face app={app} /></i> : is === 'beside' ? <Who {...on.beside[0]!} /> : null}
      <i className="ask-words">
        <span role="status">{was && !unseen ? 'Before' : a ? (a.by ? `${a.by.name}: ` : '') + lineOf(a, (ais ?? []).map((x) => nameOf(x.name))) : k ? k.said ?? 'Changed' : besideLine(on.beside)}</span>
        {on.look && !was && (k || (a?.state === 'done' && !a.by)) && <Looked look={on.look} />}
      </i>
    </button>
    {turns && !pictured && <button className="ask-way tap" type="button" onClick={flip!.go}>{unseen ? 'Play' : was ? 'After' : 'Before'}</button>}
    {way && (way.open ? <a className="ask-way tap" href={way.open} target="_blank" rel="noopener" aria-label={`Open ${nameOf(way.name)}`} onClick={() => { if (way.copy) void navigator.clipboard?.writeText(way.copy).then(() => onCopied(nameOf(way.name)), () => undefined); }}>Open</a>
      : <button className="ask-way tap" type="button" aria-label={`Copy for ${nameOf(way.name)}`} title={`Copy for ${nameOf(way.name)}`} onClick={() => void navigator.clipboard?.writeText(way.copy!).then(() => onCopied(nameOf(way.name)), () => undefined)}><Copy /></button>)}
    {a?.state === 'waiting' && ais?.length === 0 && <button className="ask-way tap" type="button" aria-label="Connect your AI" onClick={onConnect}>Connect</button>}
    {/* Of what is on the stage: beside the page as it was, a yes would read as said to that. */}
    {k && !was && <button className="ask-way ask-keep tap" type="button" onClick={() => void onKeep(k).then(setKept)}>Keep</button>}
    {shows && <button className="ask-way tap" type="button" onClick={() => onShow(a!)}>Show {a!.to!.name}</button>}
  </div>;
}

const STATE = { on: 'on it', asked: 'asked' } as const;
const calls = (a: Ai): string => [nameOf(a.name), a.has ? STATE[a.has] : a.hears ? 'hears you' : 'waits to be opened', ...(a.noticed ? [`noticed: ${a.noticed.words}`] : [])].join(', ');
/** One of them: whole where what is said reaches it by itself, and with what it has of this work. */
const One = ({ a, onPick }: { a: Ai; onPick: () => void }): JSX.Element =>
  <button className="ai tap" type="button" data-hears={a.hears ? '' : undefined} data-has={a.has} data-noticed={a.noticed ? '' : undefined} aria-label={calls(a)} title={nameOf(a.name)} onMouseDown={(e) => e.preventDefault()} onClick={onPick}><i><Face app={a.name} /></i></button>;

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

/** The most that is said at once. */
const MOST = 500;
/** What was begun and not said, by work: closed and opened again, it is there. */
const drafts = new Map<string, string>(), brought = new Map<string, Second>();

/**
 * The line, over the work: the AI it goes to, the words, and the way to send them; over it the others, one press to turn to one, and what
 * can be said in one press; an AI is called in the words too, by "@" and its name. Nothing covers the work: it plays on, and a press on it puts the line away.
 */
export function AskLine({ page, title, own, on, ais, to, words, hears, speak, onMiss, pageKey, seen, bring, onTo, onSay, onPass, onPutAway, onUndo, onClose }: {
  page: string; title: string; /** Their own page: it is changed; someone else's comes to a spin-off of theirs. */ own: boolean; on: AsksOn | null; ais: readonly Ai[]; to: string | null; /** Said before, and to be said again. */ words?: string; /** This place can hear them. */ hears: boolean; /** Opened to speak: it hears at once. */ speak?: boolean | undefined; onMiss: (why: Miss) => void;
  /** The key its link carries. */ pageKey: string | null; /** What they had on the stage before it, the last first; none where nobody is signed in, who has nothing to put with it. */ seen: readonly string[] | null; /** Opened to put another work with it. */ bring?: boolean | undefined;
  onTo: (to: string) => void; /** Kept, or not. */ onSay: (words: string, to: string | null, second: Second | null) => Promise<boolean>; /** What no AI is on, to this one. */ onPass: (a: Ask, to: string) => Promise<boolean>; /** What this AI noticed, put away. */ onPutAway: (app: string) => void; /** The change that waits for their word, taken back. */ onUndo?: () => void; onClose: () => void;
}): JSX.Element {
  const [text, setText] = useState(() => words ?? drafts.get(page) ?? ''), [sending, setSending] = useState(false), foot = useRef<HTMLFormElement>(null), field = useRef<HTMLInputElement>(null), body = useRef<HTMLLabelElement>(null), going = useRef(false);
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
      el.style.bottom = l ? l.bottom + 8 + 'px' : ''; hold();
    };
    const free = (): void => { if (!hold()) removeEventListener('resize', free); };
    follow(); vv.addEventListener('resize', follow); vv.addEventListener('scroll', follow); addEventListener('resize', follow);
    return () => { vv.removeEventListener('resize', follow); vv.removeEventListener('scroll', follow); removeEventListener('resize', follow); addEventListener('resize', free); free(); };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !e.isComposing) { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true);
  }, [onClose]);
  useEffect(() => backCloses(onClose), [onClose]);
  /** One called by its name: the next words go to it, and its name is no part of them. */
  const called = calledIn(text, ais), turnTo = (name: string, rest: string): void => { setText(rest); onTo(name); field.current?.focus({ preventScroll: true }); };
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
  const [heard, setHeard] = useState<Words | null>(null), ear = useRef<Hearing | null>(null), level = useRef<HTMLButtonElement>(null);
  const after = (more: string): string => [text.trim(), more.trim()].filter(Boolean).join(' ').slice(0, MOST);
  /** Theirs to write on, with what was heard so far. */
  const write = (): void => { if (!ear.current) return; ear.current.cancel(); ear.current = null; setText(after(whole(heard!))); setHeard(null); };
  /** They have said it: it goes. */
  const said = async (): Promise<void> => { const e = ear.current; if (!e) return; ear.current = null; setSending(true); const w = after(await e.stop()); setText(w); setHeard(null); setSending(false); void say(w); };
  const now = useRef({ write, said }); now.current = { write, said };
  const hear = (): void => {
    if (ear.current) return;
    // The keys go: the work is in sight while they speak.
    field.current?.blur(); setHeard({ said: '', soon: '' });
    ear.current = listen({ onWords: setHeard, onLevel: (v) => level.current?.style.setProperty('--level', String(v)), onRest: () => void now.current.said(), onEnd: () => now.current.write(), onMiss: (why) => { now.current.write(); onMiss(why); } });
  };
  useEffect(() => { if (speak && hears) hear(); return () => ear.current?.cancel(); }, []);
  useLayoutEffect(() => { const el = field.current; if (el && !text && !second && !heard) el.placeholder = roomFor(el, asksFor(own, to && nameOf(to)), own ? 'Change it' : 'Your spin-off'); });
  // With another work on it, what is said is of the two: what was offered for the one alone waits until it is off again.
  const ai = ais.find((a) => a.name === to), who = to && nameOf(to), pass = second ? null : passTo(on, to), undo = second ? undefined : onUndo, noticed = second ? undefined : ai?.noticed, chips = second ? [] : offers(on, ai, text.trim());
  return <div className="saying" role="dialog" aria-label={`Change ${title}`}>
    <button className="saying-out" type="button" tabIndex={-1} aria-hidden="true" onClick={onClose} />
    <form ref={foot} data-hearing={heard ? '' : undefined} onSubmit={(e) => { e.preventDefault(); if (called) turnTo(called.ais[0]!.name, called.rest); else void say(text); }}>
      {second && <OnIt key={second.page} s={second} from={from.current} goes={sending} onOff={() => put(null)} />}
      {row && others?.length ? <Seconds list={others} onPick={put} /> : called ? <div className="saying-more" role="group" aria-label="Your AIs">{called.ais.map((a) => <button key={a.name} className="saying-chip saying-ai tap" type="button" aria-label={calls(a)} onMouseDown={(e) => e.preventDefault()} onClick={() => turnTo(a.name, called.rest)}><span><Face app={a.name} />{nameOf(a.name)}</span></button>)}</div>
        : (ais.length > 1 || pass || undo || noticed || chips.length > 0) && <div className="saying-more">
        {ais.filter((a) => a.name !== to).map((a) => <One key={a.name} a={a} onPick={() => { onTo(a.name); field.current?.focus({ preventScroll: true }); }} />)}
        {pass && to && <button className="saying-chip tap" type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => void onPass(pass, to)}><span>Give it “{pass.words}”</span></button>}
        {undo && <button className="saying-chip tap" type="button" onMouseDown={(e) => e.preventDefault()} onClick={undo}><span>Undo the change</span></button>}
        {chips.map((w) => <button key={w} className="saying-chip tap" type="button" data-noticed={w === noticed?.words ? '' : undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => void say(w)}><span>{w}</span></button>)}
        {noticed && <button className="saying-chip tap" type="button" aria-label={`Hide what ${who} noticed`} onMouseDown={(e) => e.preventDefault()} onClick={() => { if (text.trim() === noticed.words) setText(''); onPutAway(noticed.app); }}><span>Hide</span></button>}
      </div>}
      <div className="saying-line">
        <button className="saying-close tap" type="button" aria-label="Back to the work" onClick={onClose}><i><Close /></i></button>
        <label ref={body}>{to && <Face key={to} app={to} />}{!heard && !second && Boolean(others?.length) && <button className="saying-with tap" type="button" aria-label="Put another work with it" aria-expanded={row} onMouseDown={(e) => e.preventDefault()} onClick={() => setRow(!row)}><Plus /></button>}<input ref={field} value={text} maxLength={MOST} onFocus={write} onChange={(e) => { const next = e.target.value, by = calledIn(next, ais); if (by?.sure) turnTo(by.ais[0]!.name, by.rest); else setText(next); }} placeholder={second ? 'Put them together' : asksFor(own, who)} aria-label={`Say what to change in ${title}${own ? '' : ', as your own spin-off'}${who ? `, to ${who}` : ''}`} enterKeyHint="send" autoComplete="off" />
          {heard && <p>{after(whole(heard)) ? <>{after(heard.said)} <span>{heard.soon}</span></> : 'Listening'}</p>}
          {heard ? <button key="ear" ref={level} className="tap" type="button" data-rests={heard.said && !heard.soon ? '' : undefined} aria-label={whole(heard) ? 'Send' : 'Stop listening'} disabled={sending} onClick={() => { if (whole(heard)) void said(); else write(); }}><i>{whole(heard) ? <Up /> : <Mic />}</i></button>
            : text.trim() ? <button key="send" className="tap" type="submit" aria-label="Send" disabled={sending} onMouseDown={(e) => e.preventDefault()}><i><Up /></i></button>
            : <>{hears && <button key="mic" className="tap" type="button" aria-label="Speak" onMouseDown={(e) => e.preventDefault()} onClick={hear}><Mic /></button>}
              {second && <button key="put" className="tap" type="submit" aria-label="Put them together" disabled={sending} onMouseDown={(e) => e.preventDefault()}><i><Up /></i></button>}</>}</label>
      </div>
    </form>
  </div>;
}
