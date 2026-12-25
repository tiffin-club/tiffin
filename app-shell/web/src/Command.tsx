import { useEffect, useState, type JSX } from 'react';
import { HermesMark } from './HermesMark.js';
import { Check, Copy } from './icons.js';

/** A line to run on another machine: its agent's picture (Hermes's unless told), the line, and one tap that copies it and says so by turning into a check. */
export function Command({ text, mark }: { text: string; mark?: JSX.Element }): JSX.Element {
  const [done, setDone] = useState(false);
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 1600); return () => clearTimeout(t); }, [done]);
  return <div className="cmd">
    {mark ?? <HermesMark size={32} />}
    <code>{text}</code>
    <button className="cmd-copy tap" type="button" aria-label="Copy" data-done={done || undefined} onClick={() => { void navigator.clipboard?.writeText(text); setDone(true); }}>{done ? <Check /> : <Copy />}</button>
  </div>;
}
