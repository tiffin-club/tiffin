import { useEffect, useLayoutEffect, useRef, useState, type JSX } from 'react';
import { createPortal } from 'react-dom';
import { chaptersOf, saveTiffin, type PageInfo, type Sheet } from './api.js';
import { faceOf } from './badge.js';
import { Close, Ribbon } from './icons.js';

/*
 * A tiffin as a magazine, all of it at once (owner 2026-12-20, plan items 3 and 5): from Focus ("lounge focus에서 전체 내용을
 * 볼 수 있게") and from a cover in Mine, its chapters first to latest, side by side, the one on stage marked; a tap opens a
 * chapter in Focus, along the tiffin. Someone else's tiffin can be saved to Mine here; the ribbon fills once it is.
 */
export function ChapterSheet({ tr, on, onOpen, onClose, given }: {
  tr: string;
  /** The chapter on stage, marked and brought into view. */
  on?: string;
  onOpen: (chapters: PageInfo[], id: string) => void;
  onClose: () => void;
  /** Chapters already in hand (Mine's Received), with no tiffin to ask for. */
  given?: Sheet;
}): JSX.Element {
  const [sheet, setSheet] = useState<Sheet | null>(given ?? null);
  const [saved, setSaved] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (given) return;
    let live = true;
    void chaptersOf(tr).then((s) => { if (live && s) { setSheet(s); setSaved(s.tiffin.saved); } });
    return () => { live = false; };
  }, [tr]);
  useLayoutEffect(() => { strip.current?.querySelector<HTMLElement>('[data-on]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [sheet]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true);
  }, []);
  const save = async (): Promise<void> => { const to = !saved; setSaved(to); if (!(await saveTiffin(tr, to))) setSaved(!to); };
  // On the body, so it covers the top bar too: inside Mine's face it sat under the bar, the title behind the Lounge/Mine pill.
  return createPortal(<div className="chapters" role="dialog" aria-label={sheet?.tiffin.subject ?? 'Chapters'}>
    <div className="chapters-head">
      <h2>{sheet?.tiffin.subject ?? ''}</h2>
      {sheet && !sheet.tiffin.own && !given && <button className="tap" type="button" aria-label={saved ? 'Saved to Mine' : 'Save to Mine'} aria-pressed={saved} onClick={() => void save()}><Ribbon on={saved} /></button>}
    </div>
    <div className="chapters-strip" ref={strip}>
      {sheet?.chapters.map((c, i) => <button key={c.id} className="chapter tap" type="button" data-on={c.id === on ? '' : undefined} onClick={() => onOpen(sheet.chapters, c.id)}>
        {((f) => <i className="chapter-face" style={f.look}>{f.title && <b className="face-title" aria-hidden="true">{f.title}</b>}</i>)(faceOf(c, c.title))}
        <span className="chapter-n">{i + 1} / {sheet.chapters.length}</span>
        <span className="chapter-title">{c.title}</span>
      </button>)}
    </div>
    {/* P1-6 (audit 12-21): twelve chapters were a 3,800 px strip to drag. Their numbers, in a row: a tap opens that chapter. */}
    {sheet && sheet.chapters.length > 2 && <nav className="chapters-index" aria-label="Chapters by number">
      {sheet.chapters.map((c, i) => <button key={c.id} className="tap" type="button" aria-label={`Chapter ${i + 1}, ${c.title}`} aria-current={c.id === on ? 'true' : undefined} onClick={() => onOpen(sheet.chapters, c.id)}>{i + 1}</button>)}
    </nav>}
    <button className="chapters-exit tap" type="button" aria-label="Close" onClick={onClose}><i><Close /></i></button>
  </div>, document.body);
}
