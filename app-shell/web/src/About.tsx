/**
 * What a work is, on a phone: the ⋯ of any place opens it. The work melts into its own colour, and on it stand its name, who can open it
 * or who made it, what made it, its versions and what people say; Like, Save, Share and one more at the foot. On a wide screen this is
 * the work screen itself (Beside.tsx), and the two columns are the same.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import { useLeaves } from './falls.js';
import { api, type Line, type PageInfo } from './api.js';
import { Facts, groundFrom, groundHad, lightOn, num, Opened, readWhole, useFacts, useRemark, Who, type Level, type Reach, type RunOf } from './Beside.js';
import { DeckFace, useRound, useSlide } from './Deck.js';
import { Back, Bin, Bookmark, Check, Flag, Heart, LeadPlay, Letters, Pen, Share } from './icons.js';
import { keepAsking } from './keep-asking.js';
import { kinOf, type Ground } from './sidework.js';
import { titleParts } from './titleparts.js';
import type { Source } from './SourceName.js';

const FAN = 3, FOOT = 136, HEAD = 88, PULLED = 72;
/** Gone to what a name in it is made with, and back: the names are open as they were. */
const unfolded: { id?: string } = {};
export function About({ page, viaKey, own, liked, onLike, saved, onSave, onShare, shared, reported, onReport, onTrash, onBack, onPlay, onMaker, onLine, onDetails, reach, onReach, plays, written, comments, run, onSource, lies, onAsk, live = false }: { /** The work itself plays under this. */ live?: boolean; lies?: { on: boolean; onTap: () => void }; /** The line to say what to change: over a game, or a work with its own buttons at the foot, this is where the door is (Door.tsx). */ onAsk?: () => void;
  onSource: (b: Source) => void;   run?: RunOf;  page: PageInfo; viaKey: string | null; own: boolean; liked: boolean; onLike: () => void; saved: boolean; onSave: () => void; onShare?: () => void; shared: boolean; reported: boolean; onReport: () => void; onTrash?: () => void;
  onBack: () => void; onPlay: () => void; onMaker?: () => void; onLine: () => void; /** Everything else that is told of it or done with it: a press on its name. */ onDetails: () => void;
  reach?: Reach; onReach: (at: Level, remix: boolean) => void; plays?: number; written?: { on: boolean; onTap: () => void }; comments?: { count: number; onOpen: () => void };
}): JSX.Element {
  const f = useFacts(page, viaKey, undefined, reach, onReach), remark = useRemark(page.id, comments?.count ?? 0, null), [line, setLine] = useState<Line | null>(null), [ground, setGround] = useState<Ground | null>(() => (page.slides ? null : groundHad(page.cover))), [open, setOpen] = useState<'reach' | 'models' | 'built' | 'took' | 'say' | 'run' | null>(() => (unfolded.id === page.id ? 'built' : null)), [sure, setSure] = useState(false);
  const at = useSlide(page.id), round = useRound(page, page.slides), [y, setY] = useState(() => innerHeight * .56), box = useRef<HTMLDivElement>(null), all = useRef<HTMLDivElement>(null), down = useRef<[number, number] | null>(null), name = titleParts(page.title).name, words = page.subtitle ?? f.details?.subtitle ?? '', likes = page.likes + (liked ? 1 : 0);
  useEffect(() => keepAsking(() => api.line(page.id, viaKey), setLine), [page.id, viaKey]);
  useEffect(() => { if (page.slides) { if (round) setGround({ c: round.tray, ink: round.ink as Ground['ink'] }); return; } let is = true; void groundFrom(page.cover, page.color).then((g) => { if (is) setGround(g); }); return () => { is = false; }; }, [page.cover, page.color, page.slides, round]);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
  useEffect(() => { unfolded.id = undefined; }, []);
  // Escape puts away what is open here, then this; what lies over it hears it first.
  const back = (): void => { unfolded.id = undefined; onBack(); }, leave = useRef(back); leave.current = back;
  useEffect(() => { const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !document.querySelector('.share')) { e.stopPropagation(); if (open || sure) { setOpen(null); setSure(false); } else leave.current(); } }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, [open, sure]);
  // Over the whole screen the keys go back to what plays (Pages.tsx), not to the rail.
  useEffect(() => { const was = document.activeElement; box.current?.focus({ preventScroll: true }); return () => { if (was instanceof HTMLElement && !was.closest('.rail')) was.focus({ preventScroll: true }); }; }, []);
  // What does not fit goes in this order: its maker's words, then the list turns inside itself, its last row half seen.
  useLayoutEffect(() => {
    const e = box.current; if (!e) return;
    const lay = (): void => {
      const list = e.querySelector<HTMLElement>('.beside-list'), top = parseFloat(getComputedStyle(e).getPropertyValue('--head')) || HEAD, room = (): number => innerHeight - FOOT - top - 40 - e.offsetHeight + (list?.offsetHeight ?? 0);
      readWhole(e); e.removeAttribute('data-tight');
      if (list) {
        list.style.height = ''; const full = list.scrollHeight, r = list.dataset.of ? 32 : 44; if (room() < Math.min(full, 110)) e.dataset.tight = '';
        const lim = Math.min(200, Math.max(66, room())), long = full > lim + 1; list.style.height = `${long ? Math.max(1, Math.floor((lim - r / 2) / r)) * r + r / 2 : full}px`; list.toggleAttribute('data-long', long);
      } else if (room() < 0) e.dataset.tight = '';
      setY(e.offsetTop);
    };
    lay(); const o = new ResizeObserver(lay); o.observe(e); addEventListener('resize', lay); return () => { o.disconnect(); removeEventListener('resize', lay); };
  });
  const kin = kinOf(line, page.id), mine = own || (!kin.made && !kin.org), n = mine ? kin.versions.length : kin.made, fan = (mine ? kin.versions.slice(-FAN) : kin.spins.slice(0, FAN).reverse().map((s) => s.n)).map((v) => v.picture);
  const tall = Math.max(innerHeight * .5, y + 60), from = Math.max(.06 * innerHeight, y - (live ? 170 : 260)), smooth = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return `rgb(from var(--ground) r g b / ${+(t * t * (3 - 2 * t)).toFixed(3)}) ${(from + (y + 6 - from) * t).toFixed(1)}px`; }).join(', ');
  const bright = document.documentElement.dataset.look !== 'dark', inkAt = (x: number): CSSProperties => { if (live) return {}; if (page.slides) return ground?.ink === '#161614' ? { color: ground.ink } : {}; const l = ground ? lightOn(page.cover, innerWidth, tall, x, 68) : 0; return (bright ? l * .8 + .2 : l * .93 + .07) > .52 ? { color: '#161614' } : {}; };
  const toggle = (what: 'reach' | 'models' | 'built' | 'took' | 'say' | 'run') => (): void => setOpen((o) => (o === what ? null : what));
  const four: [string, JSX.Element, string, (() => void) | undefined, boolean?][] = [...(onAsk ? [['Change it', <Pen size={20} />, 'Change it', onAsk] as [string, JSX.Element, string, () => void]] : []), ['Like', <Heart on={liked} size={22} />, likes > 0 ? num(likes) : 'Like', onLike, liked], ['Save', <Bookmark on={saved} />, saved ? 'Saved' : 'Save', onSave, saved], ['Share', shared ? <Check /> : <Share size={22} />, 'Share', onShare],
    own ? [sure ? 'Move to Trash' : 'Trash', <Bin />, sure ? 'Move to Trash' : 'Trash', onTrash && (() => (sure ? onTrash() : setSure(true)))] : [reported ? 'Reported' : 'Report', reported ? <Check /> : <Flag />, reported ? 'Reported' : 'Report', reported ? undefined : onReport]];
  useLeaves(all, { y: 24 });
  return <div ref={all} className="beside about" role="dialog" data-live={live ? '' : undefined} aria-label={name} data-ready={ground ? '' : undefined} style={{ '--ground': ground?.c ?? page.color, '--on': ground?.ink ?? '#fff', '--no': ground?.ink === '#161614' ? '#fff' : '#161614' } as CSSProperties}
    onPointerDown={(e) => { down.current = (e.target as Element).closest('.beside-list[data-long]') ? null : [e.clientX, e.clientY]; }} onPointerUp={(e) => { const d = down.current; down.current = null; if (d && e.clientY - d[1] > PULLED && e.clientY - d[1] > 2 * Math.abs(e.clientX - d[0])) onBack(); }}>
    {page.slides ? <div className="about-deck" aria-hidden="true" style={{ height: Math.max(0, y - 16) }}><DeckFace p={page} s={page.slides} on={at} /></div> : <i className="about-work" aria-hidden="true" style={{ height: live ? undefined : tall, backgroundImage: `linear-gradient(180deg, ${smooth})${page.cover && !live ? `, url("${page.cover}")` : ''}` }} />}
    <button className="about-held" type="button" tabIndex={-1} aria-hidden="true" style={{ height: Math.max(0, y - 16) }} onClick={back} />
    <button className="beside-back about-back tap" type="button" aria-label="Back" style={inkAt(40)} onClick={back}><Back /></button>
    <button className="beside-play about-play tap" type="button" aria-label={`Play ${name}`} style={inkAt(innerWidth - 68)} onClick={onPlay}><LeadPlay />Play</button>
    <div ref={box} className="beside-words about-words" tabIndex={-1}>
      <h1 data-long={[...name].length > 26 ? '' : undefined}><button type="button" aria-label={`${name}, details`} onClick={onDetails}>{name}</button></h1>
      {written && <button className="beside-tongue tap" type="button" aria-pressed={written.on} onClick={written.onTap}><Letters />Original language</button>}
      {words && <p>{words}</p>}
      <Facts run={run} page={page} f={f} open={open} onOpen={toggle} reach={reach} onMaker={onMaker} plays={plays} lies={lies} />
      <Opened f={f} open={open} reach={reach} run={run} W={innerWidth - 48} onSource={(b) => { unfolded.id = page.id; onSource(b); }} />
      <div className="about-foot">
        {fan.length > 1 || n > 1 || (!mine && fan.length > 0) ? <button type="button" onClick={onLine}><span className="about-fan">{fan.map((p, i) => <i key={i} style={{ '--n': i, '--i': i - (fan.length - 1) / 2, backgroundColor: page.color, ...(p ? { backgroundImage: `url("${p}")` } : {}) } as CSSProperties} />)}</span><span className="about-says">{mine ? 'Versions' : 'Made from it'} <b>{num(n)}</b></span></button>
          : kin.org ? <button type="button" onClick={onLine}><span className="about-fan"><i style={{ '--i': 0, ...(kin.org.picture ? { backgroundImage: `url("${kin.org.picture}")` } : {}) } as CSSProperties} /></span><span className="about-says">From {kin.org.maker ?? titleParts(kin.org.title).name}</span></button> : null}
        {comments && <button type="button" onClick={comments.onOpen}><span className="about-remark" dir="auto" data-none={remark ? undefined : ''}>{remark?.text ?? 'Say something'}</span><span className="about-says">{remark && <Who name={remark.name} picture={remark.picture} />}Comments{comments.count > 0 && <> <b>{comments.count}</b></>}</span></button>}
      </div>
    </div>
    <div className="about-four">{four.map(([label, icon, says, go, on], i) => <span key={i}><button type="button" className="tap" aria-label={label} aria-pressed={on} disabled={!go} data-sure={label === 'Move to Trash' ? '' : undefined} onClick={go}>{icon}</button><span aria-hidden="true">{says}</span></span>)}</div>
  </div>;
}
