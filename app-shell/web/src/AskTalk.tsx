import { useState, type JSX } from 'react';
import type { AiApp } from './api.js';
import { allOf, backLine, besideLine, cameOf, handsOf, heldLine, handTo, inTurn, isOpen, isQuiet, lineOf, nowOf, toHand, toHear, type Ask, type AsksOn, type Kept, type Told } from './asking.js';
import { AGENTS } from './Connect.js';
import { Copy, Up } from './icons.js';
import { ago } from './living.js';
import { nameOf } from './madeby.js';

/** What came of an ask and what was, one press apart. */
export interface Flip { /** The ask, or the change that waits for their word. */ of: string; was: boolean; go: () => void }
/** An app by its mark, where it has one here. */
const Face = ({ app }: { app: string }): JSX.Element | null => { const a = AGENTS.find((x) => x.seen.test(app)); return a ? <i className="ask-face" aria-hidden="true">{a.face}</i> : null; };

/** A person, by their picture or the first letter of their name. */
const Who = ({ name, picture }: { name: string; picture: string }): JSX.Element => (picture ? <img className="ask-face" src={picture} alt="" referrerPolicy="no-referrer" /> : <i className="ask-face" data-letter="" aria-hidden="true">{name.charAt(0).toUpperCase()}</i>);

/**
 * What the stage says of asks, beside its ✕ (and in the work's place, when that is up): where the person says what to change,
 * and then how that stands. One press opens the curtain on it; what came can be turned back and forth against what was, and
 * shown to the maker of the work it was made from. To that maker it says who made what, over their own work and over what came.
 * A change of their own page that they alone see yet has their yes beside it: Keep.
 */
export function AskSay({ on, ais, news, flip, onOpen, onShow, onKeep }: {
  on: AsksOn; /** Their AIs, by name (handsOf). */ ais: readonly string[]; news: ReadonlySet<string>; /** What came, against what was: which of the two is on the stage. */ flip: Flip | null; onOpen: (say: boolean) => void; onShow: (a: Ask) => void; onKeep: (k: Kept) => void;
}): JSX.Element {
  // What waits for their word comes before what is over; an ask under way is said, with the word still beside it.
  const k = on.held, now = nowOf(allOf(on), news), a = k && now?.state === 'done' && now.made?.change !== k.change ? null : now, others = !a && !k && on.beside.length > 0, turns = flip && (k ? flip.of === k.change : a?.state === 'done' && flip.of === a.id), shows = !k && turns && !flip.was && a?.to && !a.to.shown;
  return <div className="ask-say" data-is={a?.state ?? (k ? 'held' : others ? 'beside' : 'idle')}>
    <button className="tap" type="button" onClick={() => onOpen(!a && !k)}>
      {a?.by ? <Who {...a.by} /> : a?.app ?? a?.told ? <Face app={a.app ?? a.told!.app} /> : k?.app ? <Face app={k.app} /> : others ? <Who {...on.beside[0]!} /> : null}
      <span role="status">{a ? (a.by ? `${a.by.name}: ` : '') + lineOf(a, ais) : k ? k.said ?? 'Changed' : others ? besideLine(on.beside) : 'Change it'}</span>
    </button>
    {(turns || k || shows) && <div className="ask-ways">
      {turns && <button className="tap" type="button" onClick={flip.go}>{!flip.was ? 'Before' : a?.by && !a.seen ? 'Play' : 'After'}</button>}
      {/* Of what is on the stage: beside the page as it was, a yes would read as said to that. */}
      {k && !(turns && flip.was) && <button className="tap ask-keep" type="button" onClick={() => onKeep(k)}>Keep</button>}
      {shows && <button className="tap" type="button" onClick={() => onShow(a)}>Show {a.to!.name}</button>}
    </div>}
  </div>;
}

interface Word0 { flip: Flip | null; onKeep: (k: Kept) => void; onUndo: (k: Kept, again: boolean) => void }
/** The ways to go from a change that waits for their word. */
const Word = ({ k, flip, onKeep, onUndo }: Word0 & { k: Kept }): JSX.Element => <>
  {flip?.of === k.change && <button className="st-act tap" type="button" onClick={flip.go}>{flip.was ? 'After' : 'Before'}</button>}
  <button className="st-act tap" type="button" onClick={() => onUndo(k, false)}>Undo</button>
  {!(flip?.of === k.change && flip.was) && <button className="st-act tap" type="button" data-keep="" onClick={() => onKeep(k)}>Keep</button>}
</>;
/** A change of their page that waits for their word, and the one they undid last: in any talk over that page. */
export const Waiting = ({ k, gone, ...ways }: Word0 & { k?: Kept; gone: Kept | null }): JSX.Element => <>
  {k && <li data-is="change" data-now=""><p><b>{k.said ?? 'Changed'}</b><span>{[k.app && nameOf(k.app), 'Yours alone until you keep it'].filter(Boolean).join(' · ')}</span></p><div className="st-acts"><Word k={k} {...ways} /></div></li>}
  {gone && <li data-is="doing"><p>Undone: {gone.said ?? 'the last change'}</p><button className="st-act tap" type="button" onClick={() => ways.onUndo(gone, true)}>Bring back</button></li>}
</>;

/**
 * The curtain over a work that plays: what the person said to it, each with how it stands, and the line to say more. The work
 * goes on playing under it. tiffin makes nothing itself, so what waits is handed to an AI of theirs from here, in one press.
 */
export function AskTalk({ title, own, on, apps, flip, onKeep, onUndo, undone: gone, onSay, onStop, onBack, onShow, onTurn, onHide, onConnect, onCopied }: {
  title: string; /** Their own page: it is changed; someone else's comes to a spin-off of theirs. */ own: boolean; on: AsksOn | null; /** What they have connected, once read. */ apps: readonly AiApp[] | null; flip: Flip | null;
  /** Of a change that waits for their word: their yes, or the page as it was before it; `undone`, the last one, which can be brought back. */ onKeep: (k: Kept) => void; onUndo: (k: Kept, again: boolean) => void; undone: Kept | null;
  /** Kept, or not. */ onSay: (words: string) => Promise<boolean>; onStop: (a: Ask) => void; /** Their own page as it was before what came; `again`, as it came. */ onBack?: (a: Ask, again: boolean) => Promise<boolean>;
  /** To the maker of the work it was made from: what they said, what changed and the page, or all of it taken back. */ onShow: (a: Ask, on: boolean) => void; /** What someone else showed them, on the stage, or put away. */ onTurn: (a: Ask) => void; onHide: (a: Ask) => void;
  onConnect: () => void; onCopied: (app: string) => void;
}): JSX.Element {
  const [text, setText] = useState(''), [sending, setSending] = useState(false), [undone, setUndone] = useState<string | null>(null);
  const say = async (words: string): Promise<void> => {
    if (!words.trim() || sending) return;
    setSending(true);
    const ok = await onSay(words.trim());
    setSending(false);
    if (ok) { setText(''); (document.activeElement as HTMLElement | null)?.blur(); }
  };
  const hands = apps && handsOf(apps), ais = hands?.map((h) => h.name) ?? [], list = on ? inTurn(on) : [], last = list.filter((a) => !a.by).at(-1), waits = toHand(list), hear = apps && toHear(apps);
  const k = on?.held, ofIt = (a: Ask): boolean => k !== undefined && a.made?.change === k.change;
  const give = hands && waits.length > 0 && (hands.length
    ? <div className="ask-hands">{hands.map((h) => {
      const to = handTo(h, waits), copy = (): void => { if (to.copy) void navigator.clipboard?.writeText(to.copy).then(() => onCopied(h.name), () => undefined); };
      return to.open ? <a key={h.name} className="tap" href={to.open} target="_blank" rel="noopener" onClick={copy}><Face app={h.name} />Open {h.name}</a>
        : <button key={h.name} className="tap" type="button" onClick={copy}><Copy /><span>Copy for {h.name}</span></button>;
    })}{hear && <a className="tap" href={hear.open} target="_blank" rel="noopener"><Face app={hear.app.name} />Always send to {hear.app.name}</a>}</div>
    : <div className="ask-hands"><button className="tap" type="button" onClick={onConnect}>Connect your AI</button></div>);
  return <div className="st">
    <ol className="st-talk" aria-live="polite">
      {list.map((a) => [
        <li key={a.id} data-is="ask">{a.by && <Who {...a.by} />}<p>{a.by && <b>{a.by.name}</b>}{a.words}</p></li>,
        <li key={a.id + a.state} data-is={isOpen(a) ? 'doing' : 'change'} data-by={a.by ? '' : undefined} data-now={a.state === 'done' && (k ? ofIt(a) : a === last) ? '' : undefined}>
          {isOpen(a) && (a.app ?? a.told) && <Face app={a.app ?? a.told!.app} />}
          {isOpen(a) ? <p>{lineOf(a, ais)}{a.state === 'taken' && !isQuiet(a) && a.taken ? <span> · {ago(a.taken)}</span> : null}</p>
            : <p><b>{a.state === 'done' ? cameOf(a) : lineOf(a)}</b><span>{[a.app && nameOf(a.app), ago(a.ended ?? a.at), heldLine(a), backLine(a)].filter(Boolean).join(' · ')}</span></p>}
          {isOpen(a) ? <button className="st-act tap" type="button" aria-label={`Stop: ${a.words}`} onClick={() => onStop(a)}>Stop</button>
            : <div className="st-acts">
              {k && ofIt(a) && <Word {...{ k, flip, onKeep, onUndo }} />}
              {flip?.of === a.id && <button className="st-act tap" type="button" onClick={flip.go}>{flip.was ? 'After' : 'Before'}</button>}
              {flip?.of === a.id && onBack && !flip.was && <button className="st-act tap" type="button" onClick={() => void onBack(a, undone === a.id).then((ok) => { if (ok) setUndone((u) => (u === a.id ? null : a.id)); })}>{undone === a.id ? 'Bring back' : 'Undo'}</button>}
              {a.by && flip?.of !== a.id && <button className="st-act tap" type="button" aria-label={`Play what ${a.by.name} made`} onClick={() => onTurn(a)}>Play</button>}
              {a.by && <button className="st-act tap" type="button" aria-label={`Hide what ${a.by.name} made`} onClick={() => onHide(a)}>Hide</button>}
              {a.to && <button className="st-act tap" type="button" onClick={() => onShow(a, !a.to!.shown)}>{a.to.shown ? 'Take back' : `Show ${a.to.name}`}</button>}
              {(a.state === 'failed' || a.state === 'stopped') && a === last && <button className="st-act tap" type="button" onClick={() => setText(a.words)}>Say it again</button>}
            </div>}
        </li>,
      ])}
      <Waiting k={k && !list.some(ofIt) ? k : undefined} gone={gone && gone.change !== k?.change ? gone : null} {...{ flip, onKeep, onUndo }} />
      {give && <li data-is="hands">{give}</li>}
      {on?.beside.map((b) => <li key={b.name + b.since} data-is="doing"><Who {...b} /><p>{besideLine([b])}<span> · with {nameOf(b.app)} · {ago(b.since)}</span></p></li>)}
    </ol>
    <form className="st-ask" onSubmit={(e) => { e.preventDefault(); void say(text); }}>
      <input value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder={own ? 'Change this page' : 'Change it, as your spin-off'} aria-label={`Say what to change in ${title}${own ? '' : ', as your own spin-off'}`} enterKeyHint="send" />
      {text.trim() && <button className="tap" type="submit" aria-label="Send" disabled={sending}><i><Up /></i></button>}
    </form>
  </div>;
}

/** All that is open, over the dial of agents: which work, what was said to it, and how it stands. */
export function AskList({ list, ais, onOpen }: { list: readonly Told[]; ais: readonly string[]; onOpen: (a: Told) => void }): JSX.Element | null {
  return list.length === 0 ? null : <ul className="ask-list">{list.map((a) => <li key={a.id}><button className="tap" type="button" onClick={() => onOpen(a)}>
    <i style={{ background: a.cover ? `${a.color} center 30% / cover url("${a.cover}")` : a.color }} aria-hidden="true" /><span><b>{a.words}</b><small>{a.title} · {lineOf(a, ais)}</small></span></button></li>)}</ul>;
}
