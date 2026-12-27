import { useRef, type JSX } from 'react';
import { markFor } from './agents.js';
import type { Ai, Mate } from './ais.js';
import { Face } from './AskTalk.js';
import { Plus } from './icons.js';
import { nameOf } from './madeby.js';

/*
 * The way to say what to change in a work (CONTEXT.md Ask): a round glass on which their own AIs are joined to a work, the one that made it
 * first. A press, and it draws out into the field they write in, to that one (AskLine.tsx); all of theirs are one press away there, on the
 * face it goes to.
 */


/** One of them on the glass; a ring for one that has no mark, or is not there yet. */
const node = (name: string, x: number): JSX.Element => { const d = markFor(name); return d ? <path d={d} fillRule="evenodd" fill="currentColor" stroke="none" transform={`translate(${x} 0) scale(.46)`} /> : <circle cx={x + 5.5} cy={5.5} r={4} />; };

export function Door({ to, ais, busy, onPress }: { /** The one the words go to. */ to: string | null; ais: readonly Ai[]; /** One of them is at it. */ busy: boolean; onPress: () => void }): JSX.Element {
  const first = to ?? ais[0]?.name ?? '', next = ais.find((a) => a.name !== first)?.name ?? '', says = `Change it with ${first ? nameOf(first) : 'your AI'}`;
  return <button className="focus-say door tap" type="button" data-busy={busy ? '' : undefined} aria-label={says} title={says} onClick={onPress}>
    <i><svg viewBox="0 0 26 26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{node(first, 0)}{node(next, 14.5)}<path className="door-way" d="M5.5 13v4M20 13v.4a2.6 2.6 0 0 1-2.6 2.6H5.5" /><rect x="2" y="17.5" width="7" height="7.5" rx="2" strokeWidth="1.7" /></svg></i></button>;
}

/** What one is at, for whoever hears it. */
export const mateSays = (m: Mate): string => [nameOf(m.name), m.says.charAt(0).toLowerCase() + m.says.slice(1), ...(m.part ? [m.part] : []), ...(m.noticed ? [`noticed: ${m.noticed.words}`] : [])].join(', ');

/**
 * All of theirs over the field, each by its face and its name, as close as they stand: one press and the words go to it. A dot tells of the one
 * that hears by itself or is at something; what else each is at, whoever points at it or hears it is told. `called`: only those the words call
 * by "@", the one Enter turns to marked.
 */
export function Choose({ mates, to, called, onPick, onConnect }: { mates: readonly Mate[]; to: string | null; called?: { names: readonly string[]; at: number } | null; onPick: (name: string) => void; onConnect: () => void }): JSX.Element {
  // They stand where they stood as it was opened, whatever each comes to do meanwhile.
  const order = useRef(mates.map((m) => m.name));
  const list = called ? called.names.map((n) => mates.find((m) => m.name === n)!) : [...mates].sort((a, b) => order.current.indexOf(a.name) - order.current.indexOf(b.name)).filter((m) => m.name !== to);
  return <div className="choose" role="group" aria-label="Your AIs">
    {list.map((m, i) => <button key={m.name} className="ai tap" type="button" data-is={m.is} data-to={called?.at === i ? '' : undefined} data-noticed={m.noticed ? '' : undefined} aria-label={mateSays(m)} title={`${nameOf(m.name)} · ${m.says}`} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(m.name)}><i><Face app={m.name} /></i><span>{nameOf(m.name)}</span></button>)}
    {!called && <button className="ai ai-connect tap" type="button" aria-label={mates.length ? 'Connect another' : 'Connect your AI'} title={mates.length ? 'Connect another' : 'Connect your AI'} onMouseDown={(e) => e.preventDefault()} onClick={onConnect}><i><Plus /></i>{!mates.length && <span>Connect your AI</span>}</button>}
  </div>;
}
