import { DeckFace } from './Deck.js';
import { useEffect, useState, type JSX } from 'react';
import type { PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { Back, Find } from './icons.js';
import { backCloses } from './opener.js';
import { titleParts } from './titleparts.js';

/** Which works the index shows: every Lounge work, the person's uploads, or what they played or saved. */
export type Which = 'all' | 'mine' | 'played' | 'saved';
const NAMES: [Which, string][] = [['all', 'All'], ['mine', 'Mine'], ['played', 'Played'], ['saved', 'Saved']];

/** Every work by its picture and name, narrowed by what is typed. */
export function Index({ at = 'all', works, onOpen, onClose, hidden = false }: { /** Which it opens on. */ at?: Which; works: Record<Which, PageInfo[]>; onOpen: (which: Which, id: string) => void; onClose: () => void; /** A work opened from here stands over it: it waits where it was. */ hidden?: boolean }): JSX.Element {
  const [which, setWhich] = useState<Which>(at), [words, setWords] = useState('');
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !hidden) { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [onClose, hidden]);
  useEffect(() => backCloses(onClose), []);
  const q = words.trim().toLowerCase(), shown = works[which].filter((p) => !q || `${p.title} ${p.subtitle ?? ''} ${p.maker?.name ?? ''}`.toLowerCase().includes(q));
  return <div className="index" role="dialog" aria-label="Index" data-hidden={hidden ? '' : undefined}>
    <button className="index-back tap" type="button" aria-label="Back" onClick={onClose}><Back /></button>
    <div className="index-scroll">
      <h2>Index</h2>
      <label className="index-find"><Find /><input type="search" aria-label="Find" autoComplete="off" enterKeyHint="search" value={words} onChange={(e) => setWords(e.target.value)} /></label>
      <div className="index-which" role="group" aria-label="Which">{NAMES.map(([k, n]) => <button key={k} className="tap" type="button" aria-pressed={which === k} onClick={() => setWhich(k)}>{n}</button>)}</div>
      <ul className="index-grid">{shown.map((p) => <li key={p.id}>
        <button className="index-pic tap" type="button" data-page={p.id} aria-label={p.title} style={cardLook(p)} onClick={() => onOpen(which, p.id)}>{p.slides && <DeckFace p={p} s={p.slides} />}</button>
        <span>{titleParts(p.title).name}</span>
      </li>)}</ul>
    </div>
  </div>;
}
