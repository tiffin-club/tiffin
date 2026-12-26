import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import { createPortal } from 'react-dom';
import { api, type Line, type LineNode } from './api.js';
import { copySoon } from './copy-soon.js';
import { Check, Close, Fork, PlayMark } from './icons.js';
import { before, deepOf, goes, layOf, sayOver, stepIn, wayOf } from './lineway.js';
import { nameOf } from './madeby.js';
import { backCloses } from './opener.js';
import { Named } from './Named.js';

/*
 * The line of a work (docs/SPIN-OFF-LINE.md): every version of it, the work it was made from and what was made from either, as
 * one picture. It is a way to point: a tap, or a finger drawn along it, shows a step large, with what was said and what changed.
 * Change it plays that work with the line to say it on, as over any work that plays; from a version that no longer plays, Spin off
 * from here copies one sentence for an agent of theirs, an empty place opens where the new work will stand, and it is filled as it comes.
 * One screen, no scroll: a line with more than the room moves under the step chosen.
 */

/** How often the line is asked again while a place waits, and for how long. */
const AGAIN = 5000, WAITS = 20 * 60_000;
const whose = (n: LineNode): string => n.maker ?? (n.by === 'person' ? 'You' : n.by === 'tiffin' ? 'tiffin' : nameOf((n.by ?? '').replace(/^app:/, '')));

/** How wide words stand in the type of `el`; `size`, of a token of the sheet's, for a name under a step, which is not drawn yet. */
let pen: CanvasRenderingContext2D | null = null;
const wideIn = (el: Element, words: string, size?: string): number => {
  const s = getComputedStyle(el);
  pen ??= document.createElement('canvas').getContext('2d')!;
  pen.font = `500 ${size ? s.getPropertyValue(size) : s.fontSize} ${s.fontFamily}`;
  return pen.measureText(words).width;
};

/** The line at rest, in Details: only seen, and the whole of it a button. */
export function LineRow({ line, onOpen }: { line: Line; onOpen: () => void }): JSX.Element {
  const lay = layOf(line.nodes, 248, 136, { say: 8, least: 24, gap: 12 });
  return <button className="ln-row tap" type="button" aria-label={`The line of this work, ${line.nodes.length} steps`} onClick={onOpen}>
    <span className="ln-in" style={{ width: lay.wide, height: Math.min(lay.deep, 240) }}>
      <svg aria-hidden="true">{line.nodes.map((n) => { const from = before(line.nodes, n); return from && <path key={n.handle} d={wayOf(lay, from, n)} />; })}</svg>
      {line.nodes.map((n) => <span key={n.handle} className="ln-node" data-now={n.handle === line.at || undefined} data-gone={n.gone} style={{ width: lay.w, height: lay.h, transform: `translate(${lay.x(n.col)}px, ${lay.y(n.row)}px)` }}>{n.picture && <img src={n.picture} alt="" loading="lazy" />}</span>)}
    </span>
  </button>;
}

/** The steps come out of the pile they stood in (Pile.tsx), one after another, to their places. */
const FLY = { duration: 360, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' } as const, FLY_STEP = 40, FLY_MOST = 6;

export function LineView({ line: first, page, viaKey, from: pile, onChange, onWork, onClose }: { line: Line; /** Where the pile it was spread from stands. */ from?: DOMRect; /** Plays a work of the line in the app as it is. */ onWork?: (page: string) => void; /** The page it was opened from, asked again by its key while a place waits. */ page: string; viaKey?: string | null; /** Says what to change in a work of the line, on the stage. */ onChange?: (page: string) => void; onClose: () => void }): JSX.Element {
  const [line, setLine] = useState(first), [at, setAt] = useState(first.at ?? first.nodes[0]!.handle), [last, setLast] = useState<string | null>(null);
  // The step a new work was asked for from: its place waits, under the last row.
  const [grown, setGrown] = useState<string | null>(null), [did, setDid] = useState(false);
  const map = useRef<HTMLDivElement>(null), named = useRef<HTMLHeadingElement>(null), [room, setRoom] = useState<[number, number] | null>(null);
  const nodes = line.nodes, now = nodes.find((n) => n.handle === at) ?? nodes[0]!, was = nodes.find((n) => n.handle === last), from = grown ? nodes.find((n) => n.handle === grown) : undefined;
  const next = from && { row: 1 + Math.max(...nodes.map((n) => n.row)), col: from.col + 1 };
  const pick = (n: LineNode, focus = false): void => {
    if (n.handle === at) return;
    setLast(at); setAt(n.handle); setDid(false);
    if (focus) requestAnimationFrame(() => map.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus());
  };
  useLayoutEffect(() => {
    const el = map.current!, size = (): void => setRoom([el.clientWidth, el.clientHeight]), seen = new ResizeObserver(size);
    seen.observe(el); size();
    return () => seen.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = map.current;
    if (!pile || !room || !el || el.dataset.flown || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.dataset.flown = '';
    const steps = [...el.querySelectorAll<HTMLElement>('.ln-node')], places = steps.map((s) => s.getBoundingClientRect());
    el.dataset.flies = '';
    void Promise.allSettled(steps.map((s, i) => { const r = places[i]!; return s.animate([{ translate: `${pile.left + pile.width / 2 - r.left - r.width / 2}px ${pile.top + pile.height / 2 - r.top - r.height / 2}px`, scale: `${pile.width / r.width}`, opacity: 1 }, { translate: '0 0', scale: '1', opacity: 1 }], { ...FLY, delay: Math.min(i, FLY_MOST) * FLY_STEP }).finished; })).then(() => { delete el.dataset.flies; });
  }, [room]);
  // The system back and Escape close this alone.
  useEffect(() => backCloses(onClose), []);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); onClose(); return; }
      if (!e.key.startsWith('Arrow') || e.metaKey || e.ctrlKey || e.altKey) return;
      e.stopPropagation(); e.preventDefault();
      const n = goes(nodes, now, e.key);
      if (n) pick(n, true);
    };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  });
  // Its keys are its own from the start: over a work that plays, they were the work's.
  useEffect(() => { map.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus({ preventScroll: true }); }, [room !== null]);
  // A new work stands in the place that waits for it as soon as an agent has put it up.
  useEffect(() => {
    if (!grown) return;
    const until = Date.now() + WAITS, had = new Set(line.nodes.map((n) => n.page_id));
    const t = setInterval(() => {
      if (Date.now() > until) { clearInterval(t); setGrown(null); return; }
      if (document.hidden) return;
      void api.line(page, viaKey).then((l) => {
        const come = l?.nodes.find((n) => n.made_from && !had.has(n.page_id));
        if (!l || !come) return;
        setLine(l); setLast(at); setAt(come.handle); setGrown(null); setDid(false);
      });
    }, AGAIN);
    return () => clearInterval(t);
  }, [grown]);
  const copy = (): void => {
    void copySoon(Promise.resolve(`Make me a spin-off of tiffin ${at}, as a new private page`)).then((ok) => { if (ok) setDid(true); });
    setGrown(at);
  };
  const lay = room && layOf(nodes, room[0], room[1], next ? { rows: next.row + 1, cols: 1 + Math.max(next.col, ...nodes.map((n) => n.col)) } : {});
  const fits = (words: string): boolean => wideIn(map.current!, words, '--fs-1') < lay!.w + 2 * sayOver(lay!);
  // A name of the line in two lines keeps the room of two for all of them, under the words of a shorter one: nothing moves as the steps are gone through.
  const twice = (n: LineNode): boolean => Boolean(room && named.current && wideIn(named.current, n.title) > named.current.clientWidth);
  const two = twice(now), spare = !two && nodes.some(twice);
  const over = (all: number, has: number, mid: number): number => (all <= has ? 0 : Math.max(has - all, Math.min(0, has / 2 - mid)));
  const seen = next ?? now;
  const move = lay && room ? [over(lay.wide, room[0], lay.x(seen.col) + lay.w / 2), over(lay.deep, room[1], lay.y(seen.row) + lay.h / 2)] as const : [0, 0] as const;
  const way = new Set<string>();
  for (let n: LineNode | undefined = now; n && !way.has(n.handle); n = before(nodes, n)) way.add(n.handle);
  // A finger drawn along the line goes from step to step.
  const drawn = (e: React.PointerEvent): void => {
    if (!e.buttons || !lay) return;
    const r = map.current!.getBoundingClientRect(), X = e.clientX - r.left - move[0], Y = e.clientY - r.top - move[1];
    const on = nodes.find((n) => X >= lay.x(n.col) - 6 && X <= lay.x(n.col) + lay.w + 6 && Y >= lay.y(n.row) - 6 && Y <= lay.y(n.row) + lay.h + 16);
    if (on) pick(on);
  };
  const made = now.made_from ? nodes.find((n) => n.handle === now.made_from) : undefined;
  const says = now.changed ?? (made ? `Made from ${made.title}${made.version === null ? '' : `, version ${made.version}`}` : now.gone ? 'Kept no longer' : now.version === null || now.version === 1 ? 'The original' : 'Changed');
  // More rows take more of the screen, so a line spread out is seen whole for as long as the screen has it.
  const rows = next ? next.row + 1 : 1 + Math.max(...nodes.map((n) => n.row));
  return createPortal(<div className="ln" role="dialog" aria-label={`The line of ${now.title}`} style={{ '--map': `${deepOf(rows)}px` } as CSSProperties}>
    <div className="ln-stage">
      {was?.picture && <img key={was.handle} src={was.picture} alt="" />}
      {now.picture && <img key={now.handle} data-now="" src={now.picture} alt="" />}
      {now.current && <a className="ln-play tap" href={`/?p=${now.page_id}`} onClick={onWork && ((e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onWork(now.page_id); })}><PlayMark />Play</a>}
    </div>
    <button className="ln-close tap" type="button" aria-label="Close" onClick={onClose}><Close /></button>
    <div className="ln-what" aria-live="polite" data-spare={spare || undefined}><h1 ref={named} data-two={two || undefined}><Named t={now.title} /></h1><small>{whose(now)}{now.at ? ` · ${new Date(now.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}{line.more ? ` · ${line.more} more` : ''}</small><p data-words={now.words ? '' : undefined}>{now.words && <b>{now.words}</b>}<span>{says}</span></p></div>
    <div className="ln-map" ref={map} role="radiogroup" aria-label="Every version, and what was made from it" onPointerMove={drawn}>
      {lay && <div className="ln-in" style={{ transform: `translate(${move[0]}px, ${move[1]}px)`, '--over': `${sayOver(lay)}px` } as CSSProperties}>
        <svg aria-hidden="true">
          {[...nodes].sort((a, b) => Number(way.has(a.handle)) - Number(way.has(b.handle))).map((n) => { const p = before(nodes, n); return p && <path key={n.handle} data-way={way.has(n.handle) || undefined} style={{ animationDelay: `${n.col * 60}ms` }} d={wayOf(lay, p, n)} />; })}
          {from && next && <path data-next="" d={wayOf(lay, from, next)} />}
        </svg>
        {nodes.map((n) => <button key={n.handle} className="ln-node" type="button" role="radio" aria-checked={n === now} tabIndex={n === now ? 0 : -1} data-gone={n.gone} data-current={n.current || undefined}
          aria-label={`${n.title}${n.version === null ? `, by ${n.maker ?? ''}` : `, version ${n.version}`}${n.words ?? n.changed ? `: ${n.words ?? n.changed}` : ''}`} onClick={() => (n === now && n.current && onWork ? onWork(n.page_id) : pick(n))}
          style={{ width: lay.w, height: lay.h, transform: `translate(${lay.x(n.col)}px, ${lay.y(n.row)}px)`, animationDelay: `${n.col * 60}ms` }}>
          {n.picture && <img src={n.picture} alt="" draggable={false} />}<b>{stepIn(n, fits)}</b></button>)}
        {next && <span className="ln-next" aria-hidden="true" style={{ width: lay.w, height: lay.h, transform: `translate(${lay.x(next.col)}px, ${lay.y(next.row)}px)` }} />}
      </div>}
    </div>
    <div className="ln-do">
      {now.current && onChange ? <button className="ln-off tap" type="button" disabled={!now.open} onClick={() => onChange(now.page_id)}><Fork size={20} />Change it</button>
        : <button className="ln-off tap" type="button" disabled={!now.open} data-did={did || undefined} onClick={copy}>{did ? <><Check />Copied for your agent</> : <><Fork size={20} />Spin off from here</>}</button>}
    </div>
  </div>, document.body);
}
