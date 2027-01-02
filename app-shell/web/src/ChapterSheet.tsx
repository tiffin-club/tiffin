import { useState, type JSX } from 'react';
import { createPortal } from 'react-dom';
import { type BundleKind, saveTiffin, type PageInfo } from './api.js';
import { Bundle } from './Bundle.js';
import { Ribbon } from './icons.js';

/*
 * A tiffin as a magazine, all of it at once over the page playing (owner 2026-12-20, plan items 3 and 5: "lounge focus에서 전체
 * 내용을 볼 수 있게"): its chapters laid out as Mine lays them (Bundle.tsx), the one on stage ringed; a tap opens one, along the
 * tiffin. Someone else's tiffin can be saved to Mine here; the ribbon fills once it is.
 */
export function ChapterSheet({ page, known, kind, count, looked, onOpen, onClose }: {
  /** The chapter on stage, and what its tiffin has until they come: how many, and those Mine's cover came with. */
  page: PageInfo & { tr: string }; known?: PageInfo[]; kind?: BundleKind; count: number; looked: ReadonlySet<string>;
  onOpen: (chapters: PageInfo[], id: string) => void; onClose: () => void;
}): JSX.Element {
  const [kept, setKept] = useState<boolean | null>(null);
  // On the body, so it covers the top bar too.
  return createPortal(<div className="chapters" lang="en" translate="no" role="dialog" aria-label={page.tiffin}>
    <Bundle tr={page.tr} name={page.tiffin} count={count} page={page} marked known={known} kind={kind} looked={looked} onOpen={onOpen} awake here onBack={onClose}
      head={({ tiffin }) => {
        if (tiffin.own) return null;
        const saved = kept ?? tiffin.saved;
        return <button className="chapters-save tap" type="button" aria-label={saved ? 'Saved to Mine' : 'Save to Mine'} aria-pressed={saved} onClick={() => { setKept(!saved); void saveTiffin(page.tr, !saved).then((ok) => { if (!ok) setKept(saved); }); }}><Ribbon on={saved} /></button>;
      }} />
  </div>, document.body);
}
