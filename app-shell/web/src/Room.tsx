import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import type { Ai } from './ais.js';
import { Face } from './AskTalk.js';
import type { Ask } from './asking.js';
import { inkOn } from './badge.js';
import { useHeld } from './Door.js';
import { Close, Voice } from './icons.js';
import { nameOf } from './madeby.js';
import { goesDown, goesInto, opensOut, risesBy } from './onebody.js';
import { backCloses } from './opener.js';
import { roomOf } from './room.js';
import { useVivid } from './Waves.js';

/*
 * The room (CONTEXT.md): the whole screen a person is in with the AI they said something to. It draws out of the field as the words go, and
 * back into the mark on the work. The work is held at the head of it, and its colour is the ground; on that stands whose turn it is, in the
 * largest words, then what was said on both sides, and at the foot what to do now and the field to say more in. All of it is what happened
 * (room.ts): nothing in it moves but what has just come. What came of it plays there at once, and the room goes down from before it.
 */
export function Room({ ask, ais, title, color, cover, over, hears, onSay, onGive, onStop, onWatch, onPlay, onConnect, onCopied, onClose }: {
  ask: Ask; ais: readonly Ai[]; title: string; /** What the work's page stands on, and its picture, for its colour (Waves.tsx). */ color: string; cover?: string | undefined; /** The field is open over it (AskLine.tsx). */ over: boolean; hears: boolean;
  /** To the field, to this AI: `words` said before, `held` by a finger still down at this height. */ onSay: (to: string | null, o?: { words?: string; speak?: boolean; held?: number }) => void; onGive: (to: string) => void; onStop: () => void; /** To other works, while it is made. */ onWatch: () => void; onPlay: () => void; onConnect: () => void; onCopied: (app: string) => void; onClose: () => void;
}): JSX.Element {
  const el = useRef<HTMLElement>(null), body = useRef<HTMLDivElement>(null), talk = useRef<HTMLOListElement>(null), r = roomOf(ask, ais), who = r.who && nameOf(r.who), [whole, setWhole] = useState(false);
  // The room keeps the colour of the work they said it to.
  const kept = useRef({ cover, color }); if (r.is !== 'done') kept.current = { cover, color };
  const ground = useVivid(kept.current.cover, kept.current.color), ink = inkOn(ground);
  useLayoutEffect(() => opensOut(el.current!), []);
  /** Back into the mark, or the line, that stands on the work. */
  const going = useRef(false), away = (then: () => void): void => { if (going.current) return; going.current = true; void goesInto(el.current!, document.querySelector('.focus-ask .ask-bar') ?? document.querySelector('.focus-say')).then(then); }, now = useRef({ over, close: () => away(onClose) }); now.current = { over, close: () => away(onClose) };
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !now.current.over) { e.stopPropagation(); now.current.close(); } };
    addEventListener('keydown', key, true); el.current!.focus({ preventScroll: true });
    return () => removeEventListener('keydown', key, true);
  }, []);
  useEffect(() => backCloses(onClose), []);
  // More said takes more of the screen, and what is over gives it back to the work: what stands above the foot goes there, and does not jump.
  const high = useRef(0);
  useLayoutEffect(() => { const h = body.current!.offsetHeight, dy = h - high.current; if (high.current && Math.abs(dy) > 1) risesBy(body.current!.querySelectorAll('.room-ground, header, .room-talk'), dy); high.current = h; });
  // The last words are the ones in sight.
  useLayoutEffect(() => { const t = talk.current!; t.scrollTo({ top: t.scrollHeight, behavior: 'smooth' }); }, [r.talk.length]);
  /** The room goes down from before the work, which plays on. */
  const play = (): void => { if (going.current) return; going.current = true; void goesDown(el.current!).then(onPlay); };
  const say = (o?: { words?: string; speak?: boolean; held?: number }): void => { onSay(r.who, { ...(r.go.is === 'again' ? { words: ask.words } : {}), ...o }); };
  const held = useHeld(hears ? (y) => say({ speak: true, held: y }) : undefined), go = r.go, open = go.is === 'open' ? go : null, copy = (): void => { if (open?.copy) void navigator.clipboard?.writeText(open.copy).then(() => onCopied(nameOf(open.name)), () => undefined); };
  const asks = r.is === 'done' ? 'Say what next' : go.is === 'again' ? 'Say it another way' : `Say more${who ? ` to ${who}` : ''}`;
  return <section ref={el} className="room" role="dialog" aria-modal={!over} aria-label={`${title}${who ? `, with ${who}` : ''}`} data-is={r.is} data-ink={ink === '#fff' ? 'light' : 'dark'} tabIndex={-1} style={{ '--work': ground, '--ink': ink } as CSSProperties}>
    <button className="room-work" type="button" tabIndex={-1} aria-hidden="true" onClick={() => (r.is === 'done' ? play() : now.current.close())} />
    {(r.go.is === 'leave' || r.go.is === 'open' || r.go.is === 'connect') && <button className="room-stop tap" type="button" onClick={onStop}><i>Stop</i></button>}
    <div ref={body} className="room-body">
      <i className="room-ground" aria-hidden="true" />
      <header>{r.who && <Face app={r.who} />}<div role="status"><h2>{r.says}</h2>{r.last && <p key={r.last.replace(/,.*/, '')}>{r.last}</p>}</div></header>
      <ol ref={talk} className="room-talk">{r.talk.map((w, i) => <li key={`${w.at} ${i}`} data-by={w.by} data-loud={i === r.loud ? '' : undefined}><p data-whole={whole ? '' : undefined} onClick={w.by === 'me' ? () => setWhole(!whole) : undefined}>{w.words}</p>{w.heard !== undefined && <small>{w.heard ? 'Read' : 'Not read yet'}</small>}</li>)}</ol>
      <footer>
        {go.is !== 'again' && <div className="room-acts">
          {open ? open.open ? <a className="tap" data-main="" href={open.open} target="_blank" rel="noopener" onClick={copy}>Open {nameOf(open.name)}</a> : <button className="tap" type="button" data-main="" onClick={copy}>Copy for {nameOf(open.name)}</button>
            : <button className="tap" type="button" data-main="" onClick={go.is === 'play' ? play : go.is === 'connect' ? onConnect : onWatch}>{go.is === 'play' ? 'Play it' : go.is === 'connect' ? 'Connect your AI' : 'Watch something else'}</button>}
          {r.give && <button className="tap" type="button" onClick={() => onGive(r.give!)}>Give it to {nameOf(r.give)}</button>}
        </div>}
        <div className="saying-line">
          <button className="saying-close tap" type="button" aria-label="Back to the work" onClick={() => now.current.close()}><i><Close /></i></button>
          {go.is !== 'connect' && <div className="saying-field" {...held}>
            <button className="room-say" type="button" onClick={() => say()}>{r.who && <Face app={r.who} />}<span>{asks}</span></button>
            {hears && <button className="tap" type="button" aria-label="Speak" onClick={() => say({ speak: true })}><i><Voice /></i></button>}
          </div>}
        </div>
      </footer>
    </div>
  </section>;
}
