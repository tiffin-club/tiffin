import { type JSX, type ReactNode } from 'react';
import type { Cover, PageInfo } from './api.js';
import { sheetsOf } from './sheets.js';

/*
 * Mine as the tiffins the person keeps (owner 2026-12-20, plan item 5: "마인 현재 너무 중구난방임 너무 계속 스크롤"): their own
 * tiffins and the ones they saved, as covers in sheets of six (sheets.ts), each sheet one screen and the sheets side by side, each its latest chapter's picture and its name.
 * A tap plays the page the cover shows (the Mine redesign, C2: no sheet before the page); its chapters are the rail's Chapters
 * in Focus. What others sent them by a link stands as one cover of its own, Received, and plays the latest of them.
 */
export function MineCovers({ covers, received, onCover, onOpen, empty }: {
  covers: Cover[]; received: PageInfo[];
  onCover: (cover: Cover) => void;
  onOpen: (chapters: PageInfo[], id: string) => void;
  empty?: ReactNode;
}): JSX.Element {
  const all = [...covers.map((c) => ({ key: c.tr, name: c.subject, n: c.count, look: c.cover ? { backgroundImage: `url("${c.cover}")` } : { background: c.color }, go: () => onCover(c) })),
    ...(received[0] ? [{ key: 'received', name: 'Received', n: received.length, look: received[0].cover ? { backgroundImage: `url("${received[0].cover}")` } : { background: received[0].color }, go: () => onOpen(received, received[0]!.id) }] : [])];
  return <div className="covers">
    {all.length ? <div className="covers-sheets">
      {sheetsOf(all).map((sheet, i) => <div key={i} className="covers-grid">
        {sheet.map((c) => <button key={c.key} className="cover tap" type="button" aria-label={`${c.name}, ${c.n} ${c.n === 1 ? 'chapter' : 'chapters'}`} onClick={c.go}>
          <i className="cover-face" style={c.look} />
          <span className="cover-tag"><span className="cover-name">{c.name}</span>{c.n > 1 && <span className="cover-n" aria-hidden="true">{c.n}</span>}</span>
        </button>)}
      </div>)}
    </div> : empty}
  </div>;
}
