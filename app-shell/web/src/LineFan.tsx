import type { CSSProperties, JSX } from 'react';
import type { Line, PageInfo } from './api.js';
import { num } from './Beside.js';
import { kinOf } from './sidework.js';
import { titleParts } from './titleparts.js';

const FAN = 3;
/** What of its line is shown of a work in one look: its own versions, what others made from it, or the one it came from. Null for one that has none of them. */
export function fanOf(line: Line | null, page: string, own: boolean): { says: string; n?: number; of: (string | undefined)[] } | null {
  const kin = kinOf(line, page), mine = own || (!kin.made && !kin.org), n = mine ? kin.versions.length : kin.made;
  const of = (mine ? kin.versions.slice(-FAN) : kin.spins.slice(0, FAN).reverse().map((s) => s.n)).map((v) => v.picture);
  if (of.length > 1 || n > 1 || (!mine && of.length > 0)) return { says: mine ? 'Versions' : 'Made from it', n, of };
  return kin.org ? { says: `From ${kin.org.maker ?? titleParts(kin.org.title).name}`, of: [kin.org.picture] } : null;
}
/** Their pictures, the last on top. */
export const Fan = ({ of, color, className }: { of: (string | undefined)[]; color: PageInfo['color']; className: string }): JSX.Element =>
  <span className={className} aria-hidden="true">{of.map((p, i) => <i key={i} style={{ '--n': i, '--i': i - (of.length - 1) / 2, backgroundColor: color, ...(p ? { backgroundImage: `url("${p}")` } : {}) } as CSSProperties} />)}</span>;
/** The line of a work as it stands on its own screen: a press opens all of it. */
export function LineFan({ line, page, own, onOpen }: { line: Line | null; page: PageInfo; own: boolean; onOpen: () => void }): JSX.Element | null {
  const f = fanOf(line, page.id, own); if (!f) return null;
  return <button className="view-fan tap" type="button" aria-label={f.n === undefined ? f.says : `${f.says}, ${f.n}`} onClick={onOpen}><Fan className="view-cards" of={f.of} color={page.color} />{f.n !== undefined && <b>{num(f.n)}</b>}</button>;
}
