import { useState, type JSX } from 'react';

/*
 * The agreement, said in the talk (owner 12-09: the card of rows did not read as talk, and without it tiffin cannot be
 * used, so there is one way on: Agree). The papers are links inside the agent's own bubble; the way out is the
 * curtain's Back. Shaping pages from what a person tells is not asked here: telling topics next is the opt-in.
 */
export function Agree({ onAgree }: { onAgree: () => Promise<void> }): JSX.Element {
  const [busy, setBusy] = useState(false);
  return <div className="form">
    <div className="from-agent">
      <p className="say">You agree to the <a href="https://tiffin.club/terms" target="_blank" rel="noopener">Terms</a> and the <a href="https://tiffin.club/privacy" target="_blank" rel="noopener">Privacy Policy</a>.</p>
    </div>
    <button className="btn solid tap" type="button" disabled={busy} onClick={() => { setBusy(true); void onAgree().catch(() => setBusy(false)); }}>Agree</button>
  </div>;
}

export const TOPICS: readonly [string, string][] = [
  ['sports', 'Sports'], ['music', 'Music'], ['film', 'Film & TV'], ['games', 'Games'], ['tech', 'Tech'], ['science', 'Science'],
  ['food', 'Food'], ['travel', 'Travel'], ['style', 'Style'], ['art', 'Art'], ['money', 'Money'], ['news', 'News'],
];

/** What a person would like more of: taps, and "Rather not say" at the same size as every answer (Campsite About.tsx). */
export function Topics({ start, onDone }: { start: string[]; onDone: (topics: string[]) => Promise<void> }): JSX.Element {
  const [on, setOn] = useState<string[]>(start);
  const [busy, setBusy] = useState(false);
  const done = (t: string[]): void => { if (busy) return; setBusy(true); void onDone(t).catch(() => setBusy(false)); };
  return <div className="form">
    <div className="tiles">
      {TOPICS.map(([k, l]) => <button key={k} className="tile tap" type="button" aria-pressed={on.includes(k)} disabled={busy} onClick={() => setOn((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]))}>{l}</button>)}
      <button className="tile tap" type="button" disabled={busy} onClick={() => done([])}>Rather not say</button>
    </div>
    <button className="btn solid tap" type="button" disabled={!on.length || busy} onClick={() => done(on)}>Continue</button>
  </div>;
}
