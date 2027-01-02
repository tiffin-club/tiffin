import { type JSX, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { type BundleKind, chaptersOf, type PageInfo, type Sheet } from './api.js';
import { faceOf, shotFor } from './badge.js';
import { foremost, type Named, namesIn } from './bundle.js';
import { useWayBack } from './CoverGrid.js';
import { dayName } from './dates.js';
import { Back, Heart } from './icons.js';
import { runsOn } from './modelname.js';
import { backCloses } from './opener.js';
import { Preview } from './Preview.js';

/*
 * One tiffin laid out: its own works and nothing else, in Mine's place (MineCovers.tsx) and over the page playing (ChapterSheet.tsx).
 * Each kind (src/page/bundlekind.ts) has its own pace. An arena: the one people liked most in front, the others at hand, and Compare
 * lays them all out at one size, playing side by side. A daily: today's issue as a front page, those before it a list by the day. A
 * series: its parts in order. What every name begins with is said once, at the top.
 */
const PLAY = <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M7 4.5v15l13-7.5z" /></svg>;
/** As many as play at once where they are compared. */
const SIDE_BY_SIDE = 4;
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

type Work = PageInfo & { at: number; own: Named };
const Pic = ({ w, live, eager }: { w: Work; live?: boolean; eager?: boolean }): JSX.Element => {
  const { look, title } = faceOf(w, w.title);
  return <i className="bu-pic" style={w.cover ? { backgroundColor: w.color } : look}>{w.cover ? <img src={shotFor(w.cover)} alt="" draggable={false} decoding="async" loading={eager ? 'eager' : 'lazy'} /> : <b className="face-title" aria-hidden="true">{title}</b>}{live && <Preview p={w} />}</i>;
};
const Said = ({ w }: { w: Work }): JSX.Element => <b className="bu-name">{w.own.n && <span>{w.own.n}</span>}{w.own.name}</b>;
const Likes = ({ n }: { n: number }): JSX.Element | null => (n > 0 ? <span className="bu-likes"><Heart size={14} />{n.toLocaleString('en')}</span> : null);

export function Bundle({ tr, name, count, page, known, kind: told, marked, looked, head, awake, here, onOpen, onChange, onBack }: {
  tr: string; name: string; count: number; /** The one on stage, or left off. */ page: PageInfo;
  /** What its cover came with stands at once, while it is asked for again. */ known?: PageInfo[]; kind?: BundleKind;
  /** The page is on stage: ringed even in a tiffin not begun. */ marked?: boolean;
  /** The pages on stage this visit, seen before the server says so. */ looked: ReadonlySet<string>;
  /** What stands at the end of the title's line, once the tiffin is known. */ head?: (sheet: Sheet) => ReactNode;
  awake: boolean; here: boolean; onOpen: (line: PageInfo[], id: string) => void; /** Something to say to one of theirs. */ onChange?: (p: PageInfo) => void; onBack: () => void;
}): JSX.Element {
  const [got, setGot] = useState<{ tr: string; sheet: Sheet | null } | null>(null), [even, setEven] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true; setEven(false);
    void chaptersOf(tr).then((sheet) => { if (live) setGot({ tr, sheet }); });
    return () => { live = false; };
  }, [tr]);
  const part = (): void => setEven(false), way = useWayBack({ awake, here, onBack, within: even ? part : undefined });
  useEffect(() => (even && here ? backCloses(part) : undefined), [even, here]);
  const sheet = got?.tr === tr ? got.sheet : undefined, line = sheet?.chapters ?? known ?? (sheet === null ? [page] : null);
  // As it stood at first: what comes after may not lay it out anew under the finger.
  const kind = told ?? sheet?.tiffin.kind ?? 'series';
  const names = line ? namesIn(line.map((p) => p.title), name) : [], works = (line ?? []).map((p, at): Work => ({ ...p, at, own: names[at]! }));
  const begun = works.some((w) => w.seen || looked.has(w.id)), on = (w: Work): 'true' | undefined => ((marked || begun) && w.id === page.id ? 'true' : undefined), fresh = (w: Work): boolean => begun && !w.seen && !looked.has(w.id);
  const play = (w: Work): void => onOpen(line!, w.id), label = (w: Work): string => `${w.at + 1}. ${w.title}`;
  // Where it was left, or what was just left, stands in sight.
  useLayoutEffect(() => { if (line) box.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); }, [tr, page.id, line !== null, even]);

  const Cell = (w: Work, live = false): JSX.Element => <li key={w.id}><button className="bu-cell tap" type="button" data-key={w.id} aria-label={label(w)} aria-current={on(w)} onClick={() => play(w)}>
    <Pic w={w} live={live} /><span className="bu-tag">{fresh(w) && <i className="cover-new" />}<Said w={w} /></span>{kind === 'arena' && <span className="bu-by">{runsOn(w.model)}<Likes n={w.likes} /></span>}</button></li>;
  const Row = (w: Work): JSX.Element => <li key={w.id}><button className="bu-row tap" type="button" data-key={w.id} aria-label={label(w)} aria-current={on(w)} onClick={() => play(w)}>
    <Pic w={w} /><span className="bu-tag"><Said w={w} />{w.made && <small>{fresh(w) && <i className="cover-new" />}{dayName(w.made)}</small>}</span></button></li>;
  const Lead = (w: Work, also?: ReactNode): JSX.Element => <div className="bu-lead">
    <button className="bu-front tap" type="button" data-key={w.id} aria-label={label(w)} aria-current={on(w)} onClick={() => play(w)}><Pic w={w} eager /></button>
    <div className="bu-words"><Said w={w} /><p className="bu-by">{kind === 'daily' ? w.made && dayName(w.made) : <>{runsOn(w.model)}<Likes n={w.likes} /></>}</p>
      <div className="bu-do"><button className="bu-play tap" type="button" aria-label={`Play ${w.title}`} onClick={() => play(w)}>{PLAY}Play</button>{also}</div></div>
  </div>;

  const first = kind === 'arena' ? works[foremost(works)] : works.at(-1), rest = works.filter((w) => w !== first), left = begun ? works.find((w) => w.id === page.id) ?? works[0] : works[0];
  return <section className="bundle" aria-label={name} data-kind={kind} data-even={even ? '' : undefined}>
    <header className="bu-head"><button ref={way} className="mgrid-back tap" type="button" aria-label="Back" onClick={even ? part : onBack}><Back /></button><h2>{name}</h2><span className="cover-n">{line?.length ?? count}</span>
      {kind === 'arena' && works.length > 1 && <button className="bu-even tap" type="button" aria-pressed={even} onClick={() => setEven(!even)}>Compare</button>}
      {kind === 'series' && left && <button className="bu-play tap" type="button" aria-label={`Play ${left.title}`} onClick={() => play(left)}>{PLAY}Play</button>}
      {sheet && head?.(sheet)}</header>
    <div className="bu-all" ref={box}>
      {!line ? <ol className="bu-grid">{Array.from({ length: count }, (_, i) => <li key={i} aria-hidden="true"><span className="bu-cell"><i className="bu-pic" /></span></li>)}</ol>
        : kind === 'series' || even || !first ? <ol className="bu-grid">{works.map((w, i) => Cell(w, even && i < SIDE_BY_SIDE && awake && !calm()))}</ol>
        : <div className="bu-two">{Lead(first, kind === 'arena' && onChange && <button className="bench-change tap" type="button" onClick={() => onChange(first)}>Change it</button>)}
          {kind === 'daily' ? <ol className="bu-list">{[...rest].reverse().map(Row)}</ol> : <ol className="bu-grid">{rest.map((w) => Cell(w))}</ol>}</div>}
    </div>
  </section>;
}
