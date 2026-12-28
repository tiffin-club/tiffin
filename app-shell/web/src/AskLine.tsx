import { useEffect, useLayoutEffect, useRef, useState, type JSX } from 'react';
import { lookSays, pinsOf, SCREENS, turnOf, wayOf, type Ai } from './ais.js';
import { Face, Who } from './AskTalk.js';
import { besideLine, isOpen, lineOf, standOf, type Ask, type AsksOn, type Kept, type Look } from './asking.js';
import { Check, Screen, Voice } from './icons.js';
import { nameOf } from './madeby.js';

/*
 * What was said to the work that plays, and what came of it, in one line at its foot (ais.ts): there is never a second one over the work.
 * What is said next is said in the talk over it (Talk.tsx).
 */

/** What came of an ask and what was, one press apart. */
export interface Flip { /** The ask, or the change that waits for their word. */ of: string; was: boolean; go: () => void; /** The page as it was, where there is a picture of it, and the AI it was in the hands of. */ picture?: string; hand?: string | null | undefined }
/** How long a yes is seen to have gone through. */
export const KEPT_MS = 1600;

/** What the line asks for. Their own page is changed; someone else's comes to a spin-off of theirs. */
const asksFor = (own: boolean, who: string | null): string => (own ? (who ? `Change it with ${who}` : 'Change it') : who ? `Your spin-off, with ${who}` : 'Change it, as your spin-off');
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
    {k && !was && <button className="ask-way ask-keep tap" type="button" onClick={() => void onKeep(k).then(setKept)}>Show everyone</button>}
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
