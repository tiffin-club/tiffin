import { useEffect, useRef, useState, type JSX } from 'react';
import { fixesOf, passTo, turnOf, wayOf, type Ai } from './ais.js';
import { Face, Who } from './AskTalk.js';
import { besideLine, isQuiet, lineOf, type Ask, type AsksOn, type Kept } from './asking.js';
import { Check, Close, Copy, Past, Up } from './icons.js';
import { KEYBOARD_MIN, lift } from './keyboard.js';
import { nameOf } from './madeby.js';
import { backCloses } from './opener.js';

/*
 * What a person says to the work that plays, in one line at its foot (ais.ts). At rest the line is only the mark of the AI the next words
 * go to; the work called back, it has the width of the screen; pressed, it is written in where it stands, with the work playing on over it.
 * What was said and what came of it stand in that same line: there is never a second one over the work.
 */

/** What came of an ask and what was, one press apart. */
export interface Flip { /** The ask, or the change that waits for their word. */ of: string; was: boolean; go: () => void; /** The page as it was, where there is a picture of it, and the AI it was in the hands of. */ picture?: string; hand?: string | null | undefined }
/** How long a yes is seen to have gone through. */
const KEPT_MS = 1600;

/** What the line asks for. Their own page is changed; someone else's comes to a spin-off of theirs. */
const asksFor = (own: boolean, who: string | null): string => (own ? (who ? `Change it with ${who}` : 'Change it') : who ? `Your spin-off, with ${who}` : 'Change it, as your spin-off');

/**
 * The line before it is written in. Nothing said, it is the AI the next words go to and what they would do; something said, it is how that
 * stands: whose it is, the words, and the one thing to do about it. What was is a picture of it, one press from what came and back. A change
 * of their own page that they alone see yet has their yes in it: Keep. An AI that nothing reaches by itself is opened from it with their words.
 */
export function AskBar({ on, ais, to, own, wide, first, news, flip, onSay, onShow, onKeep, onConnect, onCopied }: {
  on: AsksOn; /** Their AIs, once read; none where there is nobody to say it to from here. */ ais: readonly Ai[] | null; /** Whom the next words go to. */ to: string | null; own: boolean; /** The work stands back: there is room for the whole of it. */ wide: boolean; /** They have said nothing yet. */ first: boolean;
  news: ReadonlySet<string>; flip: Flip | null; /** Writes in it; `words`: said before, to be said once more. */ onSay: (words?: string) => void; onShow: (a: Ask) => void; /** Whether it is up for everyone now. */ onKeep: (k: Kept) => Promise<boolean>; onConnect: () => void; onCopied: (app: string) => void;
}): JSX.Element | null {
  const { is, ask: a, held: k, turns, shows } = turnOf(on, news, flip), [kept, setKept] = useState(false), [blank, setBlank] = useState<string | null>(null);
  useEffect(() => { if (!kept) return; const t = setTimeout(() => setKept(false), KEPT_MS); return () => clearTimeout(t); }, [kept]);
  if (kept) return <div className="ask-bar" data-is="kept"><p role="status"><i className="ask-yes"><Check /></i><span>Kept</span></p></div>;
  if (is === 'idle') {
    if (!ais) return null;
    const who = to && nameOf(to), ai = ais.find((x) => x.name === to), says = wide ? asksFor(own, who) : first || !who ? 'Change it' : null;
    return <div className="ask-bar" data-is="idle"><button className="ask-on tap" type="button" aria-label={asksFor(own, who)} title={who ? `Change it with ${who}` : undefined} onClick={() => onSay()}>
      {to && <i className="ask-mark" data-hears={ai?.hears ? '' : undefined}><Face app={to} /></i>}{says && <span>{says}</span>}</button></div>;
  }
  const way = a && !a.by ? wayOf(a, ais ?? []) : null, app = a?.app ?? a?.told?.app ?? a?.for ?? (a ? undefined : k?.app), was = turns && flip!.was, unseen = was && a?.by && !a.seen;
  const has = a?.state === 'waiting' ? 'asked' : a?.state === 'taken' ? (isQuiet(a) ? 'quiet' : 'on') : undefined, pictured = turns && !unseen && flip!.picture && blank !== flip!.picture;
  return <div className="ask-bar" data-is={is}>
    {pictured && <button className="ask-was tap" type="button" aria-label={was ? 'After' : 'Before'} aria-pressed={was} onClick={flip!.go}><i><img src={flip!.picture} alt="" onError={() => setBlank(flip!.picture!)} /></i>{flip!.hand && <Face app={flip!.hand} />}</button>}
    <button className="ask-on tap" type="button" onClick={() => onSay(is === 'failed' && !a?.by ? a!.words : undefined)}>
      {a?.by ? <Who {...a.by} /> : app ? !pictured && <i className="ask-mark" data-has={has}><Face app={app} /></i> : is === 'beside' ? <Who {...on.beside[0]!} /> : null}
      <span role="status">{was && !unseen ? 'Before' : a ? (a.by ? `${a.by.name}: ` : '') + lineOf(a, (ais ?? []).map((x) => nameOf(x.name))) : k ? k.said ?? 'Changed' : besideLine(on.beside)}</span>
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
const calls = (a: Ai): string => [nameOf(a.name), a.has ? STATE[a.has] : a.hears ? 'hears you' : 'waits to be opened'].join(', ');
/** One of them: whole where what is said reaches it by itself, and with what it has of this work. */
const One = ({ a, onPick }: { a: Ai; onPick: () => void }): JSX.Element =>
  <button className="ai tap" type="button" data-hears={a.hears ? '' : undefined} data-has={a.has} aria-label={calls(a)} title={nameOf(a.name)} onMouseDown={(e) => e.preventDefault()} onClick={onPick}><i><Face app={a.name} /></i></button>;

/** What was begun and not said, by work: closed and opened again, it is there. */
const drafts = new Map<string, string>();

/**
 * The line, over the work: the AI it goes to, the words, and the way to send them; over it the others, one press to turn to one, and what
 * can be said in one press. Nothing covers the work: it plays on, and a press on it puts the line away.
 */
export function AskLine({ page, title, own, on, ais, to, words, onTo, onSay, onPass, onPast, onUndo, onClose }: {
  page: string; title: string; /** Their own page: it is changed; someone else's comes to a spin-off of theirs. */ own: boolean; on: AsksOn | null; ais: readonly Ai[]; to: string | null; /** Said before, and to be said again. */ words?: string;
  onTo: (to: string) => void; /** Kept, or not. */ onSay: (words: string, to: string | null) => Promise<boolean>; /** What no AI is on, to this one. */ onPass: (a: Ask, to: string) => Promise<boolean>; /** To what was said to it and what came of it, where there is any. */ onPast?: (() => void) | undefined; /** The change that waits for their word, taken back. */ onUndo?: () => void; onClose: () => void;
}): JSX.Element {
  const [text, setText] = useState(() => words ?? drafts.get(page) ?? ''), [sending, setSending] = useState(false), foot = useRef<HTMLFormElement>(null), field = useRef<HTMLInputElement>(null);
  useEffect(() => { if (text.trim()) drafts.set(page, text); else drafts.delete(page); }, [text, page]);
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
  const pass = passTo(on, to), fixes = fixesOf(on), who = to && nameOf(to);
  return <div className="saying" role="dialog" aria-label={`Change ${title}`}>
    <button className="saying-out" type="button" tabIndex={-1} aria-hidden="true" onClick={onClose} />
    <form ref={foot} onSubmit={(e) => { e.preventDefault(); void say(text); }}>
      {(ais.length > 1 || pass || onUndo || fixes.length > 0) && <div className="saying-more">
        {ais.filter((a) => a.name !== to).map((a) => <One key={a.name} a={a} onPick={() => { onTo(a.name); field.current?.focus({ preventScroll: true }); }} />)}
        {pass && to && <button className="saying-chip tap" type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => void onPass(pass, to)}><span>Give it “{pass.words}”</span></button>}
        {onUndo && <button className="saying-chip tap" type="button" onMouseDown={(e) => e.preventDefault()} onClick={onUndo}><span>Undo the change</span></button>}
        {fixes.map((w) => <button key={w} className="saying-chip tap" type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => void say(w)}><span>{w}</span></button>)}
      </div>}
      <div className="saying-line">
        <button className="saying-close tap" type="button" aria-label="Back to the work" onClick={onClose}><i><Close /></i></button>
        <label>{to && <Face key={to} app={to} />}<input ref={field} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder={asksFor(own, who)} aria-label={`Say what to change in ${title}${own ? '' : ', as your own spin-off'}${who ? `, to ${who}` : ''}`} enterKeyHint="send" autoComplete="off" />
          {text.trim() ? <button key="send" className="tap" type="submit" aria-label="Send" disabled={sending} onMouseDown={(e) => e.preventDefault()}><i><Up /></i></button>
            : onPast && <button key="past" className="tap" type="button" aria-label="What was said before" onClick={onPast}><Past /></button>}</label>
      </div>
    </form>
  </div>;
}
