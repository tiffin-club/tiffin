import { useMemo, useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import type { PageInfo } from './api.js';
import { besideIt, ROW } from './begins.js';
import { faceOf } from './badge.js';
import { Who } from './Beside.js';
import { lean } from './hand.js';
import { useLine } from './LineStrip.js';
import { titleParts } from './titleparts.js';

type Opens = (line: PageInfo[], id: string) => void;

/** Works of others in Mine: what the person played, and what they saved. A row with nothing in it is not there. */
export const Rows = ({ of, onOpen }: { of: { name: string; works: PageInfo[] }[]; onOpen: Opens }): JSX.Element => <div className="beg-rows">{of.filter((r) => r.works.length > 0).map((r) => <section key={r.name} aria-label={r.name}>
  <h3>{r.name}</h3>
  <div className="beg-row">{r.works.slice(0, ROW).map((p) => <button key={p.id} className="tap" type="button" data-page={p.id} aria-label={p.title} onClick={() => onOpen(r.works, p.id)}>
    <i style={faceOf(p, '').look} /><b>{titleParts(p.title).name}</b>{p.maker && <span><Who name={p.maker.name} picture={p.maker.picture} />{p.maker.name}</span>}
  </button>)}</div>
</section>)}</div>;

/**
 * Mine with nothing of the person's own yet, as it stands with works: a hand of cards, here a work of the Lounge with what was made
 * from it behind it, and one button that makes theirs from it. The small ones under it bring another of them to the front.
 */
export function Begins({ lead, lounge, here, onMake, onOpen, children }: { lead: PageInfo; lounge: readonly PageInfo[]; /** Mine is the face shown: only then is its line asked for. */ here: boolean; onMake: (p: PageInfo) => void; onOpen: Opens; children?: ReactNode }): JSX.Element {
  // The one it began with stays while they do, however the Lounge moves.
  const [first] = useState(lead), line = useLine(here && first.pile ? first.id : null, null, '');
  const set = useMemo(() => besideIt(first, line, lounge), [first, line, lounge]), [on, setOn] = useState(first.id), at = set.find((p) => p.id === on) ?? first;
  const back = (set.length > 1 ? set.filter((p) => p !== at) : first.pile?.of ?? []).filter((f) => f.cover).slice(0, 4), name = titleParts(at.title).name;
  return <section className="mshelf mfan" aria-label="Mine">
    <div className="mshop">
      <div className="pile cover" data-hero="">
        <button className="pile-hand tap" type="button" aria-label={at.title} style={{ '--an': `${lean(back.length + 1)}deg` } as CSSProperties} onClick={() => onOpen(set, at.id)}>
          {back.map((f, k) => <i key={k} className="pile-back" style={{ '--j': k + 1, ...faceOf(f, '').look } as CSSProperties} />).reverse()}
          <span className="pile-front"><i className="cover-face" style={faceOf(at, '').look} /></span>
        </button>
        <button className="pile-play beg-make tap" type="button" aria-label={`Make yours from ${name}`} onClick={() => onMake(at)}>Make yours</button>
        <div className="pile-name"><b>Your first one</b><span className="beg-of">{at.maker && <Who name={at.maker.name} picture={at.maker.picture} />}{name}</span></div>
        {set.length > 1 && <div className="beg-line" role="group" aria-label="Works to begin from">{set.map((p) => <button key={p.id} type="button" aria-label={p.title} aria-pressed={p === at} onClick={() => setOn(p.id)}><i style={faceOf(p, '').look} /></button>)}</div>}
      </div>
      {children}
    </div>
  </section>;
}
