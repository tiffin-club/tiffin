import { useMemo, useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import type { PageInfo } from './api.js';
import { besideIt, ROW } from './begins.js';
import { faceOf, shotFor } from './badge.js';
import { BENCH, type BenchAt } from './bench.js';
import { framed, lit, Over } from './Bench.js';
import { Who } from './Beside.js';
import { lean } from './hand.js';
import { Heart } from './icons.js';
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
export function Begins({ lead, lounge, here, at: bench, onMake, onOpen, children }: { lead: PageInfo; /** On a wide window it lies framed on the bench, as one of theirs does (Bench.tsx). */ at: BenchAt | null; lounge: readonly PageInfo[]; /** Mine is the face shown: only then is its line asked for. */ here: boolean; onMake: (p: PageInfo) => void; onOpen: Opens; children?: ReactNode }): JSX.Element {
  // The one it began with stays while they do, however the Lounge moves.
  const [first] = useState(lead), line = useLine(here && first.pile ? first.id : null, null, '');
  const set = useMemo(() => besideIt(first, line, lounge), [first, line, lounge]), [on, setOn] = useState(first.id), at = set.find((p) => p.id === on) ?? first;
  const back = (set.length > 1 ? set.filter((p) => p !== at) : first.pile?.of ?? []).filter((f) => f.cover).slice(0, 4), name = titleParts(at.title).name;
  if (bench) return <Wide bench={bench} at={at} set={set} name={name} onMake={onMake} onOpen={onOpen} onSet={setOn}>{children}</Wide>;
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

/** The same on a wide window: the work framed on the bench, what was made from it in a strip under it, and what they played in the shelf. One of the strip pressed again gives the first back. */
function Wide({ bench, at, set, name, onMake, onOpen, onSet, children }: { bench: BenchAt; at: PageInfo; set: PageInfo[]; name: string; onMake: (p: PageInfo) => void; onOpen: Opens; onSet: (id: string) => void; children?: ReactNode }): JSX.Element {
  const first = set[0]!, spun = set.slice(1), shows = at.cover ? shotFor(at.cover) : at.color;
  return <section className="mshelf mbench" aria-label="Mine" data-lone={children ? undefined : ''} style={{ '--v': bench.v, '--m': `${bench.m}px`, '--gap': `${bench.gap}px`, '--bw': `${bench.w}px`, '--fh': `${bench.h}px` } as CSSProperties}>
    <div className="bench">
      <Over of={shows} ms={BENCH.light} className="bench-light" draw={lit} />
      <button className="bench-frame beg-frame" type="button" aria-label={at.title} onClick={() => onOpen(set, at.id)}><Over of={shows} ms={BENCH.swap} className="bench-pic" draw={framed} /></button>
      <div className="bench-words">
        <div><div className="bench-head"><h2>Your first one</h2></div><p className="beg-of">{at.maker && <Who name={at.maker.name} picture={at.maker.picture} />}{name}</p></div>
        <div className="bench-do"><button className="bench-play beg-make tap" type="button" aria-label={`Make yours from ${name}`} onClick={() => onMake(at)}>Make yours</button></div>
      </div>
      {spun.length > 0 && <><h3>Spin-offs<em>{spun.length}</em></h3>
        <div className="bench-strip" role="group" aria-label="Works to begin from">{spun.map((p) => <button key={p.id} className="bench-row tap" type="button" aria-pressed={p === at} data-now={p === at ? '' : undefined} onClick={() => onSet(p === at ? first.id : p.id)}>
          <i aria-hidden="true" style={faceOf(p, '').look} /><span><b>{titleParts(p.title).name}</b><small>{p.maker?.name}{p.likes > 0 && <><Heart size={14} />{p.likes}</>}</small></span></button>)}</div></>}
    </div>
    {children && <div className="bench-shelf">{children}</div>}
  </section>;
}
