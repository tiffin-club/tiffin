import { useState, type JSX, type ReactNode } from 'react';
import type { Cover, PageInfo, Sheet } from './api.js';
import { ChapterSheet } from './ChapterSheet.js';
import { sheetsOf } from './sheets.js';

/*
 * Mine as the tiffins the person keeps (owner 2026-12-20, plan item 5: "마인 현재 너무 중구난방임 너무 계속 스크롤"): their own
 * tiffins and the ones they saved, as covers in sheets of six (sheets.ts), each sheet one screen and the sheets side by side, each its latest chapter's picture and its name; a tap
 * opens its chapters side by side (ChapterSheet). What others sent them by a link stands as one cover of its own, Received.
 */
export function MineCovers({ covers, received, onOpen, empty }: {
  covers: Cover[]; received: PageInfo[];
  onOpen: (chapters: PageInfo[], id: string) => void;
  empty?: ReactNode;
}): JSX.Element {
  const [open, setOpen] = useState<{ tr: string; given?: Sheet } | null>(null);
  const got: Sheet | undefined = received.length ? { tiffin: { id: 'received', subject: 'Received', own: true, saved: false }, chapters: received } : undefined;
  const all = [...covers.map((c) => ({ key: c.tr, name: c.subject, n: c.count, look: c.cover ? { backgroundImage: `url("${c.cover}")` } : { background: c.color }, go: () => setOpen({ tr: c.tr }) })),
    ...(got ? [{ key: 'received', name: 'Received', n: received.length, look: received[0]?.cover ? { backgroundImage: `url("${received[0].cover}")` } : { background: received[0]?.color }, go: () => setOpen({ tr: 'received', given: got }) }] : [])];
  return <div className="covers">
    {all.length ? <div className="covers-sheets">
      {sheetsOf(all).map((sheet, i) => <div key={i} className="covers-grid">
        {sheet.map((c) => <button key={c.key} className="cover tap" type="button" aria-label={`${c.name}, ${c.n} ${c.n === 1 ? 'chapter' : 'chapters'}`} onClick={c.go}>
          <i className="cover-face" style={c.look} />
          <span className="cover-name">{c.name}</span>
          {c.n > 1 && <span className="cover-n" aria-hidden="true">{c.n}</span>}
        </button>)}
      </div>)}
    </div> : empty}
    {open && <ChapterSheet tr={open.tr} {...(open.given ? { given: open.given } : {})} onClose={() => setOpen(null)} onOpen={(ch, id) => { setOpen(null); onOpen(ch, id); }} />}
  </div>;
}
