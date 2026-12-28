import { useEffect, useState, type JSX } from 'react';
import { api, type PageInfo } from './api.js';
import { Back } from './icons.js';
import { madeWith } from './modelname.js';

/** Where a turn leads: the chapter beside, or, across a tiffin's end, another tiffin's page. */
export type Beside = { title: string; tiffin?: { name: string } };

/*
 * What the work playing is, where it stands, and the ways on from it, in words alone (owner 12-26: the dark panel they were in said little and
 * hid much): its name, its tiffin and its place in it, which open all of it; what it is, in its maker's one line, and who made it; and a
 * button to each side, for the sweep along the work. What a work does not say of itself is left out. Over them, the model and thinking level
 * it was made with (owner 2026-12-24).
 */
export function Place({ page, line, at, n, prev, next, onTurn, onAll, onMaker, named = false, lined }: {
  /** The page says its name itself: over it, the name is not said again (styles.css). */ named?: boolean;
  page: PageInfo; /** Opened from Living: what changed in it, where its tiffin's name stands. */ line?: string; /** The page among its tiffin's chapters, from 0 (-1 where it is not yet known), of `n`. */ at: number; n: number;
  prev: Beside | null; next: Beside | null; onTurn: (step: 1 | -1) => void;
  /** Lays the tiffin out; none for a tiffin with nothing more to show. */ onAll?: () => void; /** It is one work in its versions, and that opens them. */ lined?: boolean; /** Opens its maker's page. */ onMaker?: () => void;
}): JSX.Element {
  // Asked of the work itself, so one reached by a link, a chapter or Mine says it as one from the Lounge does.
  const [asked, setAsked] = useState<{ id: string; of: PageInfo['madeWith'] | null }>();
  useEffect(() => {
    if (!page.id.startsWith('pg_')) return;
    let on = true;
    void api.madeOf(page.id, page.key ?? null).then((of) => { if (on) setAsked({ id: page.id, of }); });
    return () => { on = false; };
  }, [page.id, page.key]);
  const of = asked?.id === page.id ? asked.of : page.madeWith;
  const made = of ? madeWith(of.models, of.thinking).join(' + ') : '';
  const way = (to: Beside | null, step: 1 | -1): JSX.Element => {
    const label = `${step < 0 ? 'Previous' : 'Next'}${to ? `${to.tiffin ? ' tiffin' : ''}: ${to.tiffin?.name ?? to.title}` : ''}`;
    return <button className="place-way tap" type="button" data-step={step} disabled={!to} aria-label={label} title={to ? label : undefined} onClick={() => onTurn(step)}><Back /></button>;
  };
  // Its tiffin is named only where that is another name than its own.
  const where = line || (page.tiffin === (page.written ?? page.title) ? '' : page.tiffin), count = n > 1 && at >= 0 ? `${at + 1}/${n}` : '';
  const words = <><b>{page.title}</b>{(where || count) && <span>{where && <em>{where}</em>}{count && <span>{count}</span>}</span>}</>;
  return <nav className="place" data-named={named ? '' : undefined} aria-label="This work">
    {made && <p className="place-made">{made}</p>}
    <div className="place-row">
      {onAll ? <button className="place-on tap" type="button" aria-label={`${page.title}, ${at >= 0 ? `chapter ${at + 1} of ${n} of ` : ''}${page.tiffin}. ${lined ? 'Its versions' : 'Every chapter'}`} onClick={onAll}>{words}</button> : <div className="place-on">{words}</div>}
      {(prev || next) && <>{way(prev, -1)}{way(next, 1)}</>}
    </div>
    {page.subtitle && <p className="place-say">{page.subtitle}</p>}
    {page.maker && onMaker && <button className="place-maker tap" type="button" aria-label={`By @${page.maker.name}. Their works`} onClick={onMaker}>@{page.maker.name}</button>}
  </nav>;
}
