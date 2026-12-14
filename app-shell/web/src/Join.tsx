import { useState, type JSX } from 'react';
import { TOPICS, wayOn } from './topics.js';
import { TopicMark } from './icons.js';

/*
 * The agreement, said in the talk (the card of rows did not read as talk, and without it tiffin cannot be
 * used, so there is one way on: Agree). The papers are links inside the agent's own bubble; the way out is the
 * curtain's Back. Shaping pages from what a person tells is not asked here: telling topics next is the opt-in. The same
 * bubble says first that the curator is an AI: the prior notice of Korea's AI Basic Act art. 31 (tests/ai-notice.test.ts).
 */
export function Agree({ onAgree }: { onAgree: () => Promise<void> }): JSX.Element {
  const [busy, setBusy] = useState(false);
  return <div className="form">
    <div className="from-agent">
      <p className="say">I'm tiffin's curator, an AI. You agree to the <a href="https://tiffin.club/terms" target="_blank" rel="noopener">Terms</a> and the <a href="https://tiffin.club/privacy" target="_blank" rel="noopener">Privacy Policy</a>.</p>
    </div>
    <button className="btn solid tap" type="button" disabled={busy} onClick={() => { setBusy(true); void onAgree().catch(() => setBusy(false)); }}>Agree</button>
  </div>;
}

export { TOPICS };
const KO_TOPIC: Record<string, string> = { sports: '스포츠', music: '음악', film: '영화·드라마', games: '게임', tech: '기술', science: '과학', food: '음식', travel: '여행', style: '스타일', art: '미술', money: '돈', news: '뉴스' };

/** What a person would like more of: taps, then one way on, whose words follow the taps ("Rather not say" beside the taps got hit by the thumb and threw them away). */
export function Topics({ start, onDone }: { start: string[]; onDone: (topics: string[]) => Promise<void> }): JSX.Element {
  const [on, setOn] = useState<string[]>(start);
  const [busy, setBusy] = useState(false);
  const way = wayOn(on);
  const done = (t: string[]): void => { if (busy) return; setBusy(true); void onDone(t).catch(() => setBusy(false)); };
  return <div className="form">
    <div className="tiles">
      {TOPICS.map(([k, en]) => { const l = typeof navigator !== 'undefined' && /^ko/i.test(navigator.language) ? KO_TOPIC[k] : en; return <button key={k} className="tile tap" type="button" aria-pressed={on.includes(k)} disabled={busy} onClick={() => setOn((o: string[]) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]))}><TopicMark topic={k} />{l}</button>; })}
    </div>
    <button className={`btn ${on.length ? 'solid' : 'quiet'} tap`} type="button" disabled={busy} onClick={() => done(way.topics)}>{way.label}</button>
  </div>;
}
