import { useEffect, useState, type JSX } from 'react';
import { api, type Trashed } from './api.js';

/*
 * The Trash (P0-3, 2026-12-21): a page deleted, by its owner or an agent of theirs, waits here 30 days and plays nowhere.
 * Each row brings it back under the same link, or erases it now: asked twice, as an AI app's disconnect is (the × grows into
 * the red word). Only here, in the app: no agent can erase a page. The day it goes is told as a count, by the row's own text.
 */
const UNDO = 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3';
const X = 'M7 7l10 10M17 7L7 17';
const daysLeft = (until: number, now: number): number => Math.max(0, Math.ceil((until - now) / 86_400_000));

export function TrashRow({ page, asking, now, onBack, onAsk, onErase }: { page: Trashed; asking: boolean; now: number; onBack: () => void; onAsk: () => void; onErase: () => void }): JSX.Element {
  const left = daysLeft(page.until, now);
  return <li data-asking={asking || undefined}>
    <span className="conn-face" aria-hidden="true"><i className="trash-swatch" style={{ background: page.color }} /></span>
    <span className="conn-name">{page.title}<small>{page.held ? 'Under review' : left === 0 ? 'Erased today' : `Erased in ${left} ${left === 1 ? 'day' : 'days'}`}</small></span>
    {!asking && <button className="tap drop" type="button" aria-label={`Bring back ${page.title}`} onClick={onBack}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={UNDO} /></svg></button>}
    {!page.held && <button className="tap drop" type="button" aria-label={asking ? `Delete ${page.title} forever` : `Delete ${page.title} forever…`} onClick={asking ? onErase : onAsk}>
      {asking ? 'Delete forever' : <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d={X} /></svg>}</button>}
  </li>;
}

export function Trash({ onBack }: { /** A page brought back: Mine is fetched again. */ onBack: () => void }): JSX.Element {
  const [list, setList] = useState<Trashed[] | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const load = (): void => void api.trash().then(setList, () => setList([]));
  useEffect(load, []);
  useEffect(() => { if (!asking) return; const t = setTimeout(() => setAsking(null), 4000); return () => clearTimeout(t); }, [asking]);
  const now = Date.now();
  if (list && !list.length) return <ul className="conns trash" aria-label="Trash"><li><span className="conn-name">Nothing in the Trash<small>A page you delete waits here 30 days</small></span></li></ul>;
  return <ul className="conns trash" aria-busy={list === null} aria-label="Trash">
    {(list ?? []).map((t) => <TrashRow key={t.id} page={t} now={now} asking={asking === t.id}
      onBack={() => { setList((l) => l?.filter((x) => x.id !== t.id) ?? l); void api.untrash(t.id).then(onBack, load); }}
      onAsk={() => setAsking(t.id)}
      onErase={() => { setAsking(null); setList((l) => l?.filter((x) => x.id !== t.id) ?? l); void api.eraseForever(t.id).catch(load); }} />)}
  </ul>;
}
