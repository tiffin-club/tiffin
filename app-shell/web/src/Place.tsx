import { useEffect, useState, type JSX, type ReactNode } from 'react';
import { api, type PageInfo } from './api.js';
import { Back } from './icons.js';
import { madeWith } from './modelname.js';

/** Where a turn leads: the chapter beside, or, across a tiffin's end, another tiffin's page, which shows its face. */
export type Beside = { title: string; tiffin?: { name: string; color: string; cover?: string } };

/* Another tiffin's picture, once it is in. One with no picture, or not here yet, leaves no box: its colour alone read as a
 * black hole in the card (owner 12-24). */
function Face({ src }: { src: string }): JSX.Element {
  const [here, setHere] = useState(false);
  return <img src={src} alt="" hidden={!here} onLoad={() => setHere(true)} />;
}

/*
 * Where the page playing stands, and the ways on from it (owner 12-22: 38 nameless segments along the top said neither which
 * work was playing nor where the next one was, and lay over the page's own words). At the foot, beside ✕: the work's name, its
 * tiffin and its place in it, which opens the tiffin laid out; and a button to each side, for the sweep at the screen's edge.
 * A way that leads into another tiffin shows that tiffin's face before it is taken. It comes and goes with the rail and ✕.
 * Over them, for whoever comes by a link and knows neither: what the work is, in its maker's one line, and who made it. What
 * a work does not say of itself is left out. Above it all, the model and thinking level it was made with (owner 2026-12-24).
 */
export function Place({ page, line, at, n, prev, next, onTurn, onAll, onMaker, named = false, lined, says }: {
  /** What may be said to the work, and how that stands (AskTalk.tsx AskSay). */ says?: ReactNode;
  /** The page says its name itself: it is not said again. */ named?: boolean;
  page: PageInfo; /** Opened from Living: what changed in it, where its tiffin's name stands. */ line?: string; /** The page among its tiffin's chapters, from 0 (-1 where it is not yet known), of `n`. */ at: number; n: number;
  prev: Beside | null; next: Beside | null; onTurn: (step: 1 | -1) => void;
  /** Lays the tiffin out; none for a tiffin with nothing more to show. */ onAll?: () => void; /** It is one work in its versions, and that opens them. */ lined?: boolean; /** Opens its maker's page. */ onMaker?: () => void;
}): JSX.Element | null {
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
    const label = to ? `${step < 0 ? 'Previous' : 'Next'}${to.tiffin ? ' tiffin' : ''}: ${to.tiffin?.name ?? to.title}` : '';
    return <button className="place-way tap" type="button" data-step={step} disabled={!to} aria-label={label || (step < 0 ? 'Previous' : 'Next')} title={label || undefined} onClick={() => onTurn(step)}>
      <Back />{to?.tiffin?.cover && <Face key={to.tiffin.cover} src={to.tiffin.cover} />}
    </button>;
  };
  // Its tiffin is named only where that is another name than its own.
  const where = line || (page.tiffin === page.title ? '' : page.tiffin), count = n > 1 && at >= 0 ? `${at + 1}/${n}` : '';
  const label = `${page.title}, ${at >= 0 ? `chapter ${at + 1} of ${n} of ` : ''}${page.tiffin}. ${lined ? 'Its versions' : 'Every chapter'}`;
  // Beside its maker's name there is room for one more word: its place in its tiffin, or the tiffin where that is the way to it.
  const by = Boolean(page.maker && onMaker), beside = by && !line && (count || !onAll) ? '' : where;
  const place = (beside || count) && <span>{beside && <em>{beside}</em>}{count && <span>{count}</span>}</span>;
  const on = (words: ReactNode): JSX.Element => onAll ? <button className="place-on tap" type="button" aria-label={label} onClick={onAll}>{words}</button> : <div className="place-on">{words}</div>;
  const name = named ? null : <b>{page.title}</b>, about = Boolean(page.subtitle || page.maker), turns = Boolean(prev || next);
  if (!name && !page.subtitle && !by && !place && !turns && !made && !says) return null;
  return <nav className="place" data-about={about ? '' : undefined} aria-label="This work">
    {made && <p className="place-made">{made}</p>}
    {about && (name || page.subtitle) && <div className="place-say">{name}{page.subtitle && <p>{page.subtitle}</p>}</div>}
    {(!about || turns || onAll || by) && <div className="place-row">
      {turns && way(prev, -1)}
      {about ? <>
        {by && page.maker && <button className="place-maker tap" type="button" aria-label={`By @${page.maker.name}. Their works`} onClick={onMaker}>@{page.maker.name}</button>}
        {place ? on(place) : <i className="place-gap" />}
      </> : on(<>{name}{place}</>)}
      {turns && way(next, 1)}
    </div>}
    {says && <div className="place-says">{says}</div>}
  </nav>;
}
