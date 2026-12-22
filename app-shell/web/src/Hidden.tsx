import { useEffect, useState, type JSX } from 'react';
import { api, type HiddenPage } from './api.js';

/*
 * Profile → Hidden (D3, owner 12-21): the pages the person hid from Mine. Hidden from Mine alone, they still play in the
 * Lounge and on their links; one button a row shows a page in Mine again.
 */
const EYE = 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z';

export function Hidden({ onShown }: { /** A page shown again: Mine is fetched again. */ onShown: () => void }): JSX.Element {
  const [list, setList] = useState<HiddenPage[] | null>(null);
  const load = (): void => void api.hidden().then(setList, () => setList([]));
  useEffect(load, []);
  if (list && !list.length) return <ul className="conns trash" aria-label="Hidden"><li><span className="conn-name">Nothing hidden</span></li></ul>;
  return <ul className="conns trash" aria-busy={list === null} aria-label="Hidden">
    {(list ?? []).map((h) => <li key={h.id}>
      <span className="conn-face" aria-hidden="true"><i className="trash-swatch" style={h.cover ? { backgroundImage: `url("${h.cover}")`, backgroundSize: 'cover', backgroundPosition: 'center top' } : { background: h.color }} /></span>
      <span className="conn-name">{h.title}<small>{h.tiffin}</small></span>
      <button className="tap drop" type="button" aria-label={`Show ${h.title} in Mine`} onClick={() => { setList((l) => l?.filter((x) => x.id !== h.id) ?? l); void api.hidePage(h.id, false).then((ok) => (ok ? onShown() : load())); }}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={EYE} /></svg></button>
    </li>)}
  </ul>;
}
