import { useState, type JSX } from 'react';
import { createPortal } from 'react-dom';
import { saveTiffin, type Cover, type PageInfo } from './api.js';
import { faceOf } from './badge.js';
import { Face, Laid } from './CoverGrid.js';
import { Ribbon } from './icons.js';

/*
 * A tiffin as a magazine, all of it at once over the page playing (owner 2026-12-20, plan items 3 and 5: "lounge focus에서 전체
 * 내용을 볼 수 있게"): its chapters laid out as Mine lays them (CoverGrid.tsx Laid), the one on stage ringed; a tap opens one,
 * along the tiffin. Playing from Mine, the tiffins beside it stand along the foot, and a tap goes on with one of them where it
 * was left. Someone else's tiffin can be saved to Mine here; the ribbon fills once it is.
 */
export function ChapterSheet({ page, known, count, looked, beside, onOpen, onCover, onClose }: {
  /** The chapter on stage, and what its tiffin has until they come: how many, and those Mine's cover came with. */
  page: PageInfo & { tr: string }; known?: PageInfo[]; count: number; looked: ReadonlySet<string>;
  /** Mine's tiffins around this one, itself among them, in the order they stand there. */
  beside: Cover[];
  onOpen: (chapters: PageInfo[], id: string) => void; onCover: (c: Cover) => void; onClose: () => void;
}): JSX.Element {
  const [kept, setKept] = useState<boolean | null>(null);
  // On the body, so it covers the top bar too.
  return createPortal(<div className="chapters" role="dialog" aria-label={page.tiffin}>
    <Laid tr={page.tr} name={page.tiffin} count={count} page={page} marked known={known} looked={looked} onOpen={onOpen} awake here onBack={onClose}
      head={({ tiffin }) => {
        if (tiffin.own) return null;
        const saved = kept ?? tiffin.saved;
        return <button className="chapters-save tap" type="button" aria-label={saved ? 'Saved to Mine' : 'Save to Mine'} aria-pressed={saved} onClick={() => { setKept(!saved); void saveTiffin(page.tr, !saved).then((ok) => { if (!ok) setKept(saved); }); }}><Ribbon on={saved} /></button>;
      }}
      foot={beside.length > 1 && <nav className="chapters-beside" aria-label="Tiffins in Mine" ref={(el) => el?.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' })}>
        {beside.map((c) => <Face key={c.tr} c={{ key: c.tr, name: c.subject, label: c.subject, faces: [faceOf(c, c.subject)], on: c.tr === page.tr, go: () => (c.tr === page.tr ? onClose() : onCover(c)) }} />)}
      </nav>} />
  </div>, document.body);
}
