import { useEffect, useState, type JSX } from 'react';
import { api, type Maker as Made, type PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { Close, Eye, Fork, Works } from './icons.js';
import { titleParts } from './titleparts.js';

/**
 * A maker's public page, @name (owner 2026-12-20, final spec): opened by a tap on the name under one of their Lounge works.
 * Their picture and name, how many works, plays and remixes as shapes and figures, in one short row that stays with its close
 * button; then their Lounge works, newest first, two portrait tiles a row on a phone (owner 12-21, IMG_2690: one landscape card
 * a row was a feed, not a gallery). A tap on a work opens it in Focus along their works. It shows only what the Lounge already shows; it is asked by a work, never by an id.
 */
export function Maker({ page, onOpen, onClose }: { page: string; onOpen: (pages: PageInfo[], id: string) => void; onClose: () => void }): JSX.Element {
  const [m, setM] = useState<Made | null | undefined>(undefined);
  useEffect(() => { let on = true; void api.maker(page).then((x) => { if (on) setM(x); }); return () => { on = false; }; }, [page]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [onClose]);
  const line: PageInfo[] = (m?.pages ?? []).map((p) => ({ ...p, tiffin: '', likes: 0 }));
  return <div className="maker" role="dialog" aria-label={m ? `@${m.name}` : 'Maker'}>
    <header className="maker-head">
      {m && <>
        {m.picture ? <img className="maker-face" src={m.picture} alt="" referrerPolicy="no-referrer" /> : <span className="maker-face" aria-hidden="true">{m.name.slice(0, 1)}</span>}
        <div className="maker-who">
          <h2>@{m.name}</h2>
          <p className="maker-count" aria-label={`${m.pages.length} works, ${m.views} views, ${m.remixes} remixes`}><Works /><b>{m.pages.length}</b><Eye /><b>{m.views}</b>{m.remixes > 0 && <><Fork size={14} /><b>{m.remixes}</b></>}</p>
        </div>
      </>}
      <button className="maker-close tap" type="button" aria-label="Close" onClick={onClose}><Close /></button>
    </header>
    {m === null ? <p className="maker-none">This maker's page is not open.</p> : m && <div className="maker-works">
      {line.map((p) => <div key={p.id} className="slot">
        <button className="card tap" type="button" data-page={p.id} aria-label={p.title} style={cardLook(p)} onClick={() => onOpen(line, p.id)} />
        {((t) => <span className="card-name">{t.name}{t.rest && <span className="card-rest">{t.rest}</span>}</span>)(titleParts(p.title))}
      </div>)}
    </div>}
  </div>;
}
