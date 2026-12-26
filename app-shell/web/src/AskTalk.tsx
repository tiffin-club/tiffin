import { useEffect, useState, type JSX } from 'react';
import { api, type AiApp } from './api.js';
import { besideLine, handsOf, heldLine, handTo, isOpen, isQuiet, lineOf, nowOf, type Ask, type AsksOn, type Told } from './asking.js';
import { AGENTS } from './Connect.js';
import { Up } from './icons.js';
import { ago } from './living.js';
import { nameOf } from './madeby.js';

/** What came of an ask and what was, one press apart. */
export interface Flip { /** The ask. */ of: string; was: boolean; go: () => void }
/** An app by its mark, where it has one here. */
const Face = ({ app }: { app: string }): JSX.Element | null => { const a = AGENTS.find((x) => x.seen.test(app)); return a ? <i className="ask-face" aria-hidden="true">{a.face}</i> : null; };

/**
 * What the stage says of asks, beside its ✕ (and in the work's place, when that is up): where the person says what to change,
 * and then how that stands. One press opens the curtain on it; what came can be turned back and forth against what was.
 */
export function AskSay({ on, news, flip, onOpen }: {
  on: AsksOn; news: ReadonlySet<string>; /** What came, against what was: which of the two is on the stage. */ flip: Flip | null; onOpen: (say: boolean) => void;
}): JSX.Element {
  const a = nowOf(on.mine, news), others = !a && on.beside.length > 0;
  return <div className="ask-say" data-is={a?.state ?? (others ? 'beside' : 'idle')}>
    <button className="tap" type="button" onClick={() => onOpen(!a)}>
      {a?.app ? <Face app={a.app} /> : others && on.beside[0]!.picture ? <img src={on.beside[0]!.picture} alt="" referrerPolicy="no-referrer" /> : null}
      <span role="status">{a ? lineOf(a) : others ? besideLine(on.beside) : 'Change it'}</span>
    </button>
    {a?.state === 'done' && flip?.of === a.id && <button className="tap ask-flip" type="button" onClick={flip.go}>{flip.was ? 'After' : 'Before'}</button>}
  </div>;
}

/**
 * The curtain over a work that plays: what the person said to it, each with how it stands, and the line to say more. The work
 * goes on playing under it. tiffin makes nothing itself, so what waits is handed to an AI of theirs from here, in one press.
 */
export function AskTalk({ title, own, on, awake, flip, onSay, onStop, onBack, onConnect, onCopied }: {
  title: string; /** Their own page: it is changed; someone else's comes to a spin-off of theirs. */ own: boolean; on: AsksOn | null; /** The curtain is down over it. */ awake: boolean; flip: Flip | null;
  /** Kept, or not. */ onSay: (words: string) => Promise<boolean>; onStop: (a: Ask) => void; /** Their own page as it was before what came; `again`, as it came. */ onBack?: (a: Ask, again: boolean) => Promise<boolean>;
  onConnect: () => void; onCopied: (app: string) => void;
}): JSX.Element {
  const [text, setText] = useState(''), [sending, setSending] = useState(false), [apps, setApps] = useState<AiApp[] | null>(null), [undone, setUndone] = useState<string | null>(null);
  // Read as the curtain comes down, and again when they are back from connecting one.
  useEffect(() => {
    if (!awake) return;
    const read = (): void => { if (!document.hidden) void api.apps().then(setApps, () => undefined); };
    read(); document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, [awake]);
  const say = async (words: string): Promise<void> => {
    if (!words.trim() || sending) return;
    setSending(true);
    const ok = await onSay(words.trim());
    setSending(false);
    if (ok) { setText(''); (document.activeElement as HTMLElement | null)?.blur(); }
  };
  const hands = apps && handsOf(apps), list = [...(on?.mine ?? [])].reverse(), last = list.at(-1), waits = list.filter((a) => a.state === 'waiting' || isQuiet(a));
  const give = hands && waits.length > 0 && (hands.length
    ? <div className="ask-hands">{hands.map((h) => { const to = handTo(h, waits); return <a key={h.id} className="tap" href={to.open} target="_blank" rel="noopener" onClick={() => { if (to.copy) void navigator.clipboard?.writeText(to.copy).then(() => onCopied(h.name), () => undefined); }}><Face app={h.name} />Open {h.name}</a>; })}</div>
    : <div className="ask-hands"><button className="tap" type="button" onClick={onConnect}>Connect your AI</button></div>);
  return <div className="st">
    <ol className="st-talk" aria-live="polite">
      {list.map((a) => [
        <li key={a.id} data-is="ask"><p>{a.words}</p></li>,
        <li key={a.id + a.state} data-is={isOpen(a) ? 'doing' : 'change'} data-now={a.state === 'done' && a === last ? '' : undefined}>
          {a.app && isOpen(a) && <Face app={a.app} />}
          {isOpen(a) ? <p>{lineOf(a)}{a.state === 'taken' && !isQuiet(a) && a.taken ? <span> · {ago(a.taken)}</span> : null}</p>
            : <p><b>{lineOf(a)}</b><span>{a.app ? `${nameOf(a.app)} · ` : ''}{ago(a.ended ?? a.at)}{heldLine(a) && ` · ${heldLine(a)}`}</span></p>}
          {isOpen(a) && <button className="st-act tap" type="button" aria-label={`Stop: ${a.words}`} onClick={() => onStop(a)}>Stop</button>}
          {flip?.of === a.id && <button className="st-act tap" type="button" onClick={flip.go}>{flip.was ? 'After' : 'Before'}</button>}
          {flip?.of === a.id && onBack && !flip.was && <button className="st-act tap" type="button" onClick={() => void onBack(a, undone === a.id).then((ok) => { if (ok) setUndone((u) => (u === a.id ? null : a.id)); })}>{undone === a.id ? 'Bring back' : 'Undo'}</button>}
          {(a.state === 'failed' || a.state === 'stopped') && a === last && <button className="st-act tap" type="button" onClick={() => setText(a.words)}>Say it again</button>}
        </li>,
      ])}
      {give && <li data-is="hands">{give}</li>}
      {on?.beside.map((b) => <li key={b.name + b.since} data-is="doing">{b.picture ? <img className="ask-face" src={b.picture} alt="" referrerPolicy="no-referrer" /> : <Face app={b.app} />}<p>{besideLine([b])}<span> · with {nameOf(b.app)} · {ago(b.since)}</span></p></li>)}
    </ol>
    <form className="st-ask" onSubmit={(e) => { e.preventDefault(); void say(text); }}>
      <input value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder={own ? 'Change this page' : 'Change it, as your spin-off'} aria-label={`Say what to change in ${title}${own ? '' : ', as your own spin-off'}`} enterKeyHint="send" />
      {text.trim() && <button className="tap" type="submit" aria-label="Send" disabled={sending}><i><Up /></i></button>}
    </form>
  </div>;
}

/** All that is open, over the dial of agents: which work, what was said to it, and how it stands. */
export function AskList({ list, onOpen }: { list: readonly Told[]; onOpen: (a: Told) => void }): JSX.Element | null {
  return list.length === 0 ? null : <ul className="ask-list">{list.map((a) => <li key={a.id}><button className="tap" type="button" onClick={() => onOpen(a)}>
    <i style={{ background: a.color }} aria-hidden="true" /><span><b>{a.words}</b><small>{a.title} · {lineOf(a)}</small></span></button></li>)}</ul>;
}
