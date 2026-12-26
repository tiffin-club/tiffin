import { useEffect, useLayoutEffect, useRef, useState, type JSX } from 'react';
import { fixesOf, lookSays, offers, passTo, pinsOf, rowOf, SCREENS, turnOf, wayOf, type Ai } from './ais.js';
import { Face, Who } from './AskTalk.js';
import { besideLine, isQuiet, lineOf, type Ask, type AsksOn, type Kept, type Look } from './asking.js';
import { Check, Close, Copy, Past, Screen, Up } from './icons.js';
import { KEYBOARD_MIN, lift } from './keyboard.js';
import { nameOf } from './madeby.js';
import { backCloses } from './opener.js';

/*
 * The AIs a person has connected, at the foot of the work that plays (ais.ts): the row of them, the one thing said over it, and the line
 * they say the next one on. A press on one and its mark leaves the row for the line; what is said goes to it, with the work playing on.
 */

/** What came of an ask and what was, one press apart. */
export interface Flip { /** The ask, or the change that waits for their word. */ of: string; was: boolean; go: () => void; /** The page as it was, where there is a picture of it, and the AI it was in the hands of. */ picture?: string; hand?: string | null | undefined }
/** How long a yes is seen to have gone through. */
const KEPT_MS = 1600;

/** tiffin's look at their page, screen by screen: a broken outline until it has been played there, full once it plays, with a mark where something was found. It only tells: nothing waits for it that did not before. */
const Looked = ({ look }: { look: Look }): JSX.Element => <i className="ask-look" role="img" aria-label={lookSays(look)}>{SCREENS.map((s) => <i key={s} data-has={look.on[s]}><Screen kind={s} /></i>)}</i>;
/** The look, where nothing else is said over the row: while it is on, a moment once it is in, and for as long as the page did not pass. */
function useLook(look: Look | null): Look | null {
  const was = useRef(look?.is), [fresh, setFresh] = useState(false);
  useEffect(() => { const came = was.current === 'waiting' && look?.is === 'passed'; was.current = look?.is; setFresh(came); if (!came) return; const t = setTimeout(() => setFresh(false), 2 * KEPT_MS); return () => clearTimeout(t); }, [look?.is]);
  return look && (look.is === 'waiting' || look.is === 'failed' || fresh || (look.is === 'passed' && was.current === 'waiting')) ? look : null;
}

/**
 * What the stage says of asks, over the row (and in the work's place, when that is up): how what they said stands, and what came. What
 * was is a picture of it: one press turns to it, one more back. A change of their own page that they alone see yet has their yes beside
 * it: Keep. An AI that nothing reaches by itself is opened from here with their words in it.
 */
export function AskSay({ on, ais, news, flip, onOpen, onLine, onAgain, onShow, onKeep, onConnect, onCopied }: {
  on: AsksOn; /** Their AIs, once read. */ ais: readonly Ai[] | null; news: ReadonlySet<string>; flip: Flip | null; onOpen: () => void; /** To the line, where what was found is one press from being said. */ onLine: () => void; /** The same words, to be said once more. */ onAgain: (a: Ask) => void; onShow: (a: Ask) => void; /** Whether it is up for everyone now. */ onKeep: (k: Kept) => Promise<boolean>; onConnect: () => void; onCopied: (app: string) => void;
}): JSX.Element | null {
  const { is, ask: a, held: k, turns, shows } = turnOf(on, news, flip), [kept, setKept] = useState(false), [blank, setBlank] = useState<string | null>(null), rest = useLook(on.look ?? null);
  useEffect(() => { if (!kept) return; const t = setTimeout(() => setKept(false), KEPT_MS); return () => clearTimeout(t); }, [kept]);
  if (kept) return <div className="ask-say" data-is="kept"><p role="status"><i className="ask-yes"><Check /></i><span>Kept</span></p></div>;
  if (is === 'idle') return !rest ? null : <div className="ask-say" data-is="look">{fixesOf(on).length ? <button className="tap" type="button" onClick={onLine}><Looked look={rest} /></button> : <p role="status"><Looked look={rest} /></p>}</div>;
  const way = a && !a.by ? wayOf(a, ais ?? []) : null, app = a?.app ?? a?.told?.app ?? a?.for ?? (a ? undefined : k?.app), was = turns && flip!.was, unseen = was && a?.by && !a.seen;
  const has = a?.state === 'waiting' ? 'asked' : a?.state === 'taken' ? (isQuiet(a) ? 'quiet' : 'on') : undefined;
  return <div className="ask-say" data-is={is}>
    {turns && !unseen && flip!.picture && blank !== flip!.picture && <button className="ask-was tap" type="button" aria-label={was ? 'After' : 'Before'} aria-pressed={was} onClick={flip!.go}><i><img src={flip!.picture} alt="" onError={() => setBlank(flip!.picture!)} /></i>{flip!.hand && <Face app={flip!.hand} />}</button>}
    <button className="tap" type="button" onClick={() => (is === 'failed' && !a!.by ? onAgain(a!) : onOpen())}>
      {a?.by ? <Who {...a.by} /> : app ? <i className="ask-mark" data-has={has}><Face app={app} /></i> : is === 'beside' ? <Who {...on.beside[0]!} /> : null}
      <i className="ask-words">
        <span role="status">{was && !unseen ? 'Before' : a ? (a.by ? `${a.by.name}: ` : '') + lineOf(a, (ais ?? []).map((x) => nameOf(x.name))) : k ? k.said ?? 'Changed' : besideLine(on.beside)}</span>
        {on.look && !was && (k || (a?.state === 'done' && !a.by)) && <Looked look={on.look} />}
      </i>
    </button>
    <div className="ask-ways">
      {turns && (unseen || !flip!.picture || blank === flip!.picture) && <button className="tap" type="button" onClick={flip!.go}>{unseen ? 'Play' : was ? 'After' : 'Before'}</button>}
      {way && (way.open ? <a className="tap" href={way.open} target="_blank" rel="noopener" onClick={() => { if (way.copy) void navigator.clipboard?.writeText(way.copy).then(() => onCopied(nameOf(way.name)), () => undefined); }}>Open {nameOf(way.name)}</a>
        : <button className="tap" type="button" onClick={() => void navigator.clipboard?.writeText(way.copy!).then(() => onCopied(nameOf(way.name)), () => undefined)}><Copy />Copy for {nameOf(way.name)}</button>)}
      {a?.state === 'waiting' && ais?.length === 0 && <button className="tap" type="button" onClick={onConnect}>Connect your AI</button>}
      {/* Of what is on the stage: beside the page as it was, a yes would read as said to that. */}
      {k && !was && <button className="tap ask-keep" type="button" onClick={() => void onKeep(k).then(setKept)}>Keep</button>}
      {shows && <button className="tap" type="button" onClick={() => onShow(a!)}>Show {a!.to!.name}</button>}
    </div>
  </div>;
}

const STATE = { on: 'on it', asked: 'asked' } as const;
const saw = (a: Ai): string => (a.noticed ? `, noticed: ${a.noticed.words}` : ''), calls = (a: Ai): string => nameOf(a.name) + ', ' + (a.has ? STATE[a.has] : a.hears ? 'hears you' : 'waits to be opened') + saw(a);
/** One of them: whole where what is said reaches it by itself, and with what it has of this work. `out`: its mark is in the line, or in what is said over the row. */
const One = ({ a, out, word, picked, onPick }: { a: Ai; out: boolean; word?: string; picked?: boolean; onPick: () => void }): JSX.Element =>
  <button className="ai tap" type="button" data-hears={a.hears ? '' : undefined} data-has={a.has} data-noticed={a.noticed ? '' : undefined} data-out={out ? '' : undefined} aria-label={word ? `${word}, with ${nameOf(a.name)}${saw(a)}` : calls(a)} title={nameOf(a.name)} aria-pressed={picked} onMouseDown={(e) => e.preventDefault()} onClick={onPick}><i>{!out && <Face app={a.name} />}</i>{word && <b>{word}</b>}</button>;

/** The row of them. With none connected, or before they are in, it is the words alone; the first time, the words stand beside the one that would take them. */
export function AiRow({ ais, to, first, over, onPick }: { ais: readonly Ai[] | null; /** Whom the next words go to. */ to: string | null; /** They have said nothing yet. */ first: boolean; /** The one whose mark is in what is said over the row. */ over: string | null; onPick: (to: string | null) => void }): JSX.Element | null {
  if (!ais) return null;
  const { row, more } = rowOf(ais, (innerWidth < 720 ? 4 : 7) - (first ? 1 : 0), to);
  return <div className="ais" role="group" aria-label="Change it">
    {ais.length === 0 ? <button className="ai tap" type="button" onClick={() => onPick(null)}><b>Change it</b></button>
      : row.map((a) => <One key={a.name} a={a} out={a.name === over} {...(first && a.name === to ? { word: 'Change it' } : {})} onPick={() => onPick(a.name)} />)}
    {more > 0 && <button className="ai tap" type="button" aria-label={`${more} more`} onClick={() => onPick(null)}><i>+{more}</i></button>}
  </div>;
}

/**
 * What their AIs noticed, on the work itself: each by its mark, at the point it was seen. A press on one names that AI and brings the
 * line with its words in it, theirs to change; nothing is said, and nothing made, by the pin. `held`: the line is up, to this one: its pin
 * alone stays, to show what the words are about.
 */
export function Pins({ ais, held, onPick }: { ais: readonly Ai[]; held?: string | null; onPick: (app: string, words: string) => void }): JSX.Element {
  const box = useRef<HTMLDivElement>(null), [stage, setStage] = useState<{ w: number; h: number; foot: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current!, foot = document.querySelector('.focus-ask');
    const at = (): void => { const b = el.getBoundingClientRect(); setStage((s) => (held !== undefined && s ? s : { w: b.width, h: b.height, foot: (foot?.getBoundingClientRect().top ?? b.bottom) - b.top })); };
    const seen = new ResizeObserver(at); seen.observe(el); if (foot) seen.observe(foot); at();
    return () => seen.disconnect();
  }, [held !== undefined]);
  return <div className="pins" ref={box}>{stage && pinsOf(ais, stage).map((p) => (held === undefined || held === p.app) && <button key={p.app} className="pin tap" type="button" style={{ left: p.x, top: p.y }} title={p.words} aria-label={`${nameOf(p.app)} noticed: ${p.words}`} tabIndex={held === undefined ? 0 : -1} onClick={() => onPick(p.app, p.words)}><i><Face app={p.app} /></i></button>)}</div>;
}

/** What was begun and not said, by work: closed and opened again, it is there. */
const drafts = new Map<string, string>();

/**
 * The line, over the work: the AI it goes to, the words, and the way to send them; over it the others, one press to turn to one, and what
 * can be said in one press. Nothing covers the work: it plays on, and a press on it puts the line away.
 */
export function AskLine({ page, title, own, on, ais, to, words, onTo, onSay, onPass, onPutAway, onPast, onClose }: {
  page: string; title: string; /** Their own page: it is changed; someone else's comes to a spin-off of theirs. */ own: boolean; on: AsksOn | null; ais: readonly Ai[]; to: string | null; /** Said before, and to be said again. */ words?: string;
  onTo: (to: string) => void; /** Kept, or not. */ onSay: (words: string, to: string | null) => Promise<boolean>; /** What no AI is on, to this one. */ onPass: (a: Ask, to: string) => Promise<boolean>; /** What this AI noticed, put away. */ onPutAway: (app: string) => void; /** To what was said to it and what came of it, where there is any. */ onPast?: (() => void) | undefined; onClose: () => void;
}): JSX.Element {
  const [text, setText] = useState(() => words ?? drafts.get(page) ?? ''), [sending, setSending] = useState(false), foot = useRef<HTMLFormElement>(null), field = useRef<HTMLInputElement>(null);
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
  const say = async (w: string): Promise<void> => {
    if (!w.trim() || sending) return;
    setSending(true); const ok = await onSay(w.trim(), to); setSending(false);
    if (ok && w === text) drafts.delete(page);
  };
  const pass = passTo(on, to), ai = ais.find((a) => a.name === to), noticed = ai?.noticed, chips = offers(on, ai, text.trim()), who = to && nameOf(to);
  return <div className="saying" role="dialog" aria-label={`Change ${title}`}>
    <button className="saying-out" type="button" tabIndex={-1} aria-hidden="true" onClick={onClose} />
    <form ref={foot} onSubmit={(e) => { e.preventDefault(); void say(text); }}>
      {(ais.length > 1 || pass || noticed || chips.length > 0) && <div className="saying-more">
        {ais.length > 1 && ais.map((a) => <One key={a.name} a={a} out={a.name === to} picked={a.name === to} onPick={() => { onTo(a.name); field.current?.focus({ preventScroll: true }); }} />)}
        {pass && to && <button className="saying-chip tap" type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => void onPass(pass, to)}><span>Give it “{pass.words}”</span></button>}
        {chips.map((w) => <button key={w} className="saying-chip tap" type="button" data-noticed={w === noticed?.words ? '' : undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => void say(w)}><span>{w}</span></button>)}
        {noticed && <button className="saying-chip tap" type="button" aria-label={`Hide what ${who} noticed`} onMouseDown={(e) => e.preventDefault()} onClick={() => { if (text.trim() === noticed.words) setText(''); onPutAway(noticed.app); }}><span>Hide</span></button>}
      </div>}
      <div className="saying-line">
        <button className="saying-close tap" type="button" aria-label="Back to the work" onClick={onClose}><i><Close /></i></button>
        <label>{to && <Face key={to} app={to} />}<input ref={field} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder={own ? (who ? `Change it with ${who}` : 'Change it') : who ? `Your spin-off, with ${who}` : 'Change it, as your spin-off'} aria-label={`Say what to change in ${title}${own ? '' : ', as your own spin-off'}${who ? `, to ${who}` : ''}`} enterKeyHint="send" autoComplete="off" />
          {text.trim() ? <button key="send" className="tap" type="submit" aria-label="Send" disabled={sending} onMouseDown={(e) => e.preventDefault()}><i><Up /></i></button>
            : onPast && <button key="past" className="tap" type="button" aria-label="What was said before" onClick={onPast}><Past /></button>}</label>
      </div>
    </form>
  </div>;
}
