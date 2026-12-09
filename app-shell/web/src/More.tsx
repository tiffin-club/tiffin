import type { JSX } from 'react';
import type { PageInfo } from './api.js';
import { Flag, Star, Turn } from './icons.js';

/*
 * The page's More (owner 12-09: it did nothing; Campsite's opened Description, Favorite, Report). A sheet from the foot:
 * which page this is and whose, then turn it over, keep it as a favorite, report it. State is shape: a filled star, a
 * report that dims once sent. The page holds while the sheet is up.
 */
export function More({ page, favorite, reported, onTurn, onFavorite, onReport, onClose }: {
  page: PageInfo; favorite: boolean; reported: boolean; onTurn: () => void; onFavorite: () => void; onReport: () => void; onClose: () => void;
}): JSX.Element {
  return <>
    <button className="veil tap" type="button" aria-label="Close" onClick={onClose} />
    <div className="sheet" role="dialog" aria-label={page.title}>
      <i className="sheet-grip" aria-hidden="true" />
      <div className="sheet-head"><small>{page.tiffin}</small><b>{page.title}</b></div>
      <div className="rows">
        <button className="row tap" type="button" onClick={onTurn}><span className="row-mark"><Turn /></span>Turn over</button>
        <button className="row tap" type="button" aria-pressed={favorite} onClick={onFavorite}><span className="row-mark"><Star on={favorite} /></span>Favorite</button>
        <button className="row tap" type="button" disabled={reported} data-done={reported || undefined} onClick={onReport}><span className="row-mark"><Flag /></span>{reported ? 'Reported' : 'Report'}</button>
      </div>
    </div>
  </>;
}
