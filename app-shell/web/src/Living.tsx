import { useLayoutEffect, useMemo, useRef, type CSSProperties, type JSX, type ReactNode } from 'react';
import type { PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { Plus } from './icons.js';
import { InPlace } from './InPlace.js';
import { ago, inOrder, isFresh, pageOf } from './living.js';
import type { Living as Kept } from './useLiving.js';

/** How many of the person's own pages are offered while Living holds none. */
const OFFER = 6;

/*
 * Living (living.ts), as a magazine's contents page. The first page stands as itself, playing, the whole stage drawn small;
 * a tap lets it grow into the stage, the same page going on (inplace.ts). Under it, or beside it on a wide screen, the rest:
 * one that changed has its picture and the line of its change, one already looked at is only its name. Whether something is
 * new is said by that shape: no dot, no count. The list alone scrolls, and only once it is longer than its room.
 */
export function Living({ kept, awake, onOpen, own, onKeep, empty }: {
  kept: Kept; /** The face is on and nothing plays over it. */ awake: boolean;
  /** Plays a page along the line it was read in. */ onOpen: (line: PageInfo[], id: string) => void;
  /** The person's own pages, offered while there is nothing here yet. */ own: PageInfo[]; onKeep: (p: PageInfo) => void;
  /** What stands where they have no page of their own either. */ empty?: ReactNode;
}): JSX.Element | null {
  const list = useMemo(() => inOrder(kept.items ?? [], kept.order), [kept.items, kept.order]);
  const line = useMemo(() => list.map(pageOf), [list]);
  const face = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null);
  const lead = list[0], page = line[0];
  // The first page is laid out at the stage's own size and drawn small, so it is the page as it plays, and growing it moves nothing in it.
  const read = (): void => {
    const f = face.current, l = frame.current; if (!f || !l) return;
    // Laid out, not as it is seen: the face may still be turning with the cube.
    const w = f.offsetWidth, h = f.offsetHeight, lw = l.offsetWidth; if (!w || !lw) return;
    let x = 0, y = 0; for (let e: HTMLElement | null = l; e && e !== f; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
    for (const [k, v] of Object.entries({ '--w': w + 'px', '--h': h + 'px', '--ratio-w': String(w / h), '--lh': l.offsetHeight + 'px', '--s': String(lw / w), '--x': x + 'px', '--y': y + 'px' })) f.style.setProperty(k, v);
  };
  useLayoutEffect(() => {
    read();
    const ro = new ResizeObserver(read);
    for (const e of [face.current, frame.current]) if (e) ro.observe(e);
    return () => ro.disconnect();
  }, [Boolean(lead)]);
  if (!kept.items) return null;
  const open = (id: string): void => { read(); onOpen(line, id); };
  if (!lead || !page) {
    return own.length ? <div className="living" data-none="">
      <h2 className="mshelf-name">Keep in Living</h2>
      <div className="lv-offer">{own.slice(0, OFFER).map((p) => <button key={p.id} className="lv-pick tap" type="button" aria-label={`Keep ${p.title} in Living`} onClick={() => onKeep(p)}>
        <span className="lv-face" style={cardLook(p)}><i><Plus /></i></span><b>{p.title}</b>
      </button>)}</div>
    </div> : <>{empty}</>;
  }
  const rest = list.slice(1), fresh = isFresh(lead, kept.seen);
  const row = (i: typeof lead): JSX.Element => {
    const isNew = isFresh(i, kept.seen);
    return <li key={i.id}><button className="lv-row tap" type="button" data-fresh={isNew ? '' : undefined} onClick={() => open(i.id)}>
      {isNew && <span className="lv-face" aria-hidden="true" style={cardLook({ color: i.color, ...(i.cover ? { cover: i.cover } : {}) })} />}
      <span className="lv-words"><b>{i.title}</b>{isNew && i.changelog_line && <span>{i.changelog_line}</span>}</span>
      <time>{ago(i.changed_at ?? i.updated_at)}</time>
    </button></li>;
  };
  return <div className="living" ref={face}>
    <div className="lv-lead" data-fresh={fresh ? '' : undefined}>
      <div className="lv-frame" ref={frame}>
        <div className="lv-page" style={cardLook(page) as CSSProperties}><InPlace key={page.id} p={page} quiet={!awake} /></div>
        <button className="lv-hit" type="button" tabIndex={-1} aria-hidden="true" onClick={() => open(lead.id)} />
      </div>
      <button className="lv-say tap" type="button" onClick={() => open(lead.id)}>
        <span className="lv-words"><b>{lead.title}</b>{lead.changelog_line && <span>{lead.changelog_line}</span>}</span>
        <time>{ago(lead.changed_at ?? lead.updated_at)}</time>
      </button>
    </div>
    {rest.length > 0 && <ol className="lv-rest">{rest.map(row)}</ol>}
  </div>;
}
