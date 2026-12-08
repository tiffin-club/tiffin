import { useState, type JSX } from 'react';

/** The Terms and the Privacy Policy, and an unticked choice to let what they tell shape their first pages (Campsite Welcome.tsx). */
export function Agree({ onAgree, onLater }: { onAgree: (personal: boolean) => Promise<void>; onLater: () => void }): JSX.Element {
  const [personal, setPersonal] = useState(false);
  const [busy, setBusy] = useState(false);
  return <div className="form">
    <div className="rows">
      <a className="row" href="https://tiffin.club/terms" target="_blank" rel="noopener">Terms<span aria-hidden="true">↗</span></a>
      <a className="row" href="https://tiffin.club/privacy" target="_blank" rel="noopener">Privacy Policy<span aria-hidden="true">↗</span></a>
      <button className="row" type="button" role="switch" aria-checked={personal} onClick={() => setPersonal((p) => !p)}>Shape my first pages from what I tell<i className="switch" aria-hidden="true" /></button>
    </div>
    <div className="choices">
      <button className="btn solid tap" type="button" disabled={busy} onClick={() => { setBusy(true); void onAgree(personal).catch(() => setBusy(false)); }}>Agree</button>
      <button className="btn quiet tap" type="button" onClick={onLater}>Not now</button>
    </div>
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
