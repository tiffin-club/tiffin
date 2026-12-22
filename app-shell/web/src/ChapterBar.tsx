import { useEffect, useState, type JSX } from 'react';
import { chaptersOf, type PageInfo, type Sheet } from './api.js';
import { barOf, hasChapters } from './chaptercount.js';

/*
 * Focus's place in its tiffin, by shape (audit 2, owner 12-21 decisions): one segment a chapter along the top, the one on stage
 * lit, those before it half lit; a tap on a segment opens that chapter, along the tiffin, as the chapters sheet does. It comes
 * and goes with the rail and ✕ (styles.css data-chrome).
 */
export function ChapterBar({ tr, on, onOpen }: { tr: string; on: string; onOpen: (chapters: PageInfo[], id: string) => void }): JSX.Element | null {
  const [sheet, setSheet] = useState<Sheet | null>(null);
  useEffect(() => {
    let live = true;
    void chaptersOf(tr).then((s) => { if (live) setSheet(s); });
    return () => { live = false; };
  }, [tr]);
  if (!sheet || !hasChapters(sheet.chapters.length)) return null;
  const { at, n } = barOf(sheet.chapters, on);
  return <nav className="chapter-bar" aria-label={at >= 0 ? `Chapter ${at + 1} of ${n}` : `${n} chapters`} data-many={n > 20 ? '' : undefined}>
    {sheet.chapters.map((c, i) => <button key={c.id} type="button" title={c.title} aria-label={`${i + 1}. ${c.title}`} aria-current={i === at ? 'page' : undefined}
      data-read={i < at ? '' : undefined} onClick={() => { if (i !== at) onOpen(sheet.chapters, c.id); }}><i /></button>)}
  </nav>;
}
