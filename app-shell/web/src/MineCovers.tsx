import { type JSX, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Cover, PageInfo } from './api.js';
import { LEAD_SHOWN, leadOf, newestOf, PASSED, passedOf, passOver, cardOf, sharesOf, shelvesOf, WALL_UNDER, wallOf } from './shelves.js';
import { MineLead } from './MineLead.js';
import { dayName } from './dates.js';
import { type Card, Chevron, Face, Grid, Laid } from './CoverGrid.js';
import { faceOf } from './badge.js';
import { besideOf, lineOfCover, pageOfCover } from './mine-open.js';
import { laidOn, RECEIVED } from './leave.js';
import { everyWork, found } from './find.js';
import { Find } from './icons.js';

/*
 * Mine as the tiffins the person keeps (owner 2026-12-20, plan item 5: "마인 현재 너무 중구난방임 너무 계속 스크롤"), on one
 * screen that never scrolls down: three shelves one above the other (the Mine redesign, C2), each going sideways, latest
 * upload first (owner 12-23): the latest upload day's tiffins under its name ('Today'); Continue, a tiffin begun and not
 * finished; All, every other tiffin, a date on each day's first. The shelves are worked out as the covers come (shelves.ts).
 * What a tap does is what the card shows (owner 12-22: "안 보이는 것들이 너무 많아 … 구분이 좀 이상해"; 40 works stood behind
 * one picture that played one of them): one picture plays it; several pictures are a tiffin of several, and a tap lays all of
 * its chapters out in Mine's place. On Continue the picture is the one chapter left off, so it plays; the name under it lays
 * the rest out. What others sent by a link stands as one cover of its own, Received, first in All.
 * A shelf shows twelve (P1-8, audit 12-21: All was one row 11,571 px wide, its end out of a mouse's reach); a shelf with
 * more opens, by its name, as a grid of pages in Mine's place, turned by a button a page or the arrow keys. A tiffin's
 * chapters are laid out in the same grid (CoverGrid.tsx).
 * With room to spare (a tablet, a computer) the three stand on one wall that fills the screen, line after line, nothing past its
 * edge; a shelf's name and a day stand over its first card (shelves.ts wallOf, owner 12-24: one tiffin on Continue took a third of the screen).
 * Over the shelves, on a floor of its own, the page that just came for them, playing (MineLead.tsx, owner 12-24); with none, the shelves alone.
 * The glass at the shelves' top looks through every work in hand, the Lounge's too (find.ts, review 12-23), in that grid again.
 */
const SHELF = 12;

export function MineCovers({ covers, received, lounge, looked, stage, playing, shows, onShown, awake, here, clear, onLead, onCover, onOpen, empty }: {
  covers: Cover[]; received: PageInfo[]; /** The Lounge's works, to look through. */ lounge: PageInfo[];
  /** The pages on stage this visit, seen before the server says so. */
  looked: ReadonlySet<string>;
  /** The tiffin playing from Mine: what lies laid out follows it, so closing it leads to where the person is. */
  stage?: string;
  /** The work in Focus, from wherever it was opened; `shows`, opened from no shelf, Mine shows it once Focus is left (leave.ts), and says so: once as it
   * does, for the covers to be asked again, and once it is `done`. */
  playing?: PageInfo; shows: boolean; onShown: (done: boolean) => void;
  /** Mine is the face shown (`here`), and nothing plays over it (`awake`): only then are the keys Mine's. */
  awake: boolean; here: boolean;
  /** Nothing of the app's lies over it (the curtain, a sheet, the profile): the lead plays. */
  clear: boolean;
  /** The lead is the floor shown, or not. */
  onLead: (on: boolean) => void;
  /** Goes on with a tiffin where it was left. */
  onCover: (cover: Cover) => void;
  /** Plays one chapter along the line it was laid out in; `mine` where that line is a tiffin of Mine's. */
  onOpen: (chapters: PageInfo[], id: string, mine: boolean) => void;
  empty?: ReactNode;
}): JSX.Element {
  // Taken as the covers come: those in hand first, then those just asked for, in which it may have come. Settled after two seconds or once a page is
  // opened, it is kept to the visit's end: nothing changes place under a finger, and the way out of Focus leads back to it.
  const [led, setLed] = useState<string | null | undefined>(undefined);
  const settled = useRef(false);
  useEffect(() => {
    settled.current = false; if (!here) { setLed(undefined); return; }
    const t = window.setTimeout(() => { settled.current = true; }, LEAD_SHOWN);
    return () => clearTimeout(t);
  }, [here]);
  useEffect(() => { if (playing) settled.current = true; }, [playing]);
  useEffect(() => {
    if (here && (led === undefined || !settled.current) && covers.length) { const c = leadOf(covers, passedOf(localStorage.getItem(PASSED)), Date.now()); setLed(c && newestOf(c)); }
  }, [here, covers]);
  const lead = led ? covers.find((c) => c.line?.some((p) => p.id === led) || c.id === led) : undefined;
  const leadLine = lead && (lineOfCover(lead) ?? [pageOfCover(lead)]) as PageInfo[], leadPage = leadLine?.find((p) => p.id === led);
  const [stood, setStood] = useState(false), counted = useRef<string | null>(null);
  useEffect(() => { if (!led) counted.current = null; }, [led]);
  useEffect(() => {
    if (!led || !stood || counted.current === led) return;
    const t = window.setTimeout(() => { counted.current = led; localStorage.setItem(PASSED, JSON.stringify(passOver(passedOf(localStorage.getItem(PASSED)), led, covers.map(newestOf)))); }, LEAD_SHOWN);
    return () => clearTimeout(t);
  }, [led, stood]);
  const shelves = useMemo(() => shelvesOf(covers, lead?.tr), [covers, lead?.tr]);
  const [open, setOpen] = useState<string | null>(null);
  const [laid, setLaid] = useState<string | null>(null);
  /** What is looked for; null while nothing is. */
  const [asked, setAsked] = useState<string | null>(null);
  const works = useMemo(() => everyWork([...[...covers].sort((a, b) => b.latest - a.latest).flatMap((c) => [...(lineOfCover(c) ?? [pageOfCover(c)])].reverse()) as PageInfo[], ...received], lounge, new Set(covers.filter((c) => c.own).map((c) => c.tr))), [covers, received, lounge]);
  const hits = useMemo(() => (asked === null ? [] : found(works, asked)), [works, asked]);
  useEffect(() => { if (stage) setLaid((l) => (l && l !== RECEIVED ? stage : l)); }, [stage]);
  const card = (c: Cover): Card => ({ key: c.tr, name: c.subject, ...(c.count > 1
    ? { label: `${c.subject}, ${c.count} chapters`, count: `${c.count}`, faces: c.faces.map((f) => faceOf(f, f.title)), go: () => setLaid(c.tr) }
    : { label: c.subject, faces: [faceOf(c, c.subject)], go: () => onCover(c) }) });
  const going = (c: Cover): Card => ({ key: c.tr, name: c.subject, label: `${c.title}, chapter ${c.at} of ${c.count} of ${c.subject}`, count: `${c.at}/${c.count}`, faces: [faceOf(c, c.title)], go: () => onCover(c), all: () => setLaid(c.tr) });
  const given: Card[] = !received[0] ? [] : [{ key: RECEIVED, name: 'Received', label: `Received, ${received.length}`, faces: received.slice(0, 4).map((p) => faceOf(p, p.title)),
    ...(received.length > 1 ? { count: `${received.length}`, go: () => setLaid(RECEIVED) } : { go: () => onOpen(received, received[0]!.id, false) }) }];
  // The date stands on the picture of each day's first tiffin in All: where one day ends and the next begins.
  const dated = shelves.all.map((c, i): Card => { const day = dayName(c.latest); return i && dayName(shelves.all[i - 1]!.latest) === day ? card(c) : { ...card(c), day }; });
  const newest = shelves.recent[0] ? dayName(shelves.recent[0].latest) : 'Today';
  const rows = ([[newest, shelves.recent.map((c) => (c.seen > 0 && c.seen < c.count ? going(c) : card(c)))], ['Continue', shelves.going.map(going)], ['All', [...given, ...dated]]] as [string, Card[]][])
    .filter(([, list]) => list.length);
  const [floor, setFloor] = useState<HTMLDivElement | null>(null), [room, setRoom] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    if (!floor) return;
    // Its padding keeps clear of the header and the home bar; what is inside it is the wall's.
    const read = (): void => { const s = getComputedStyle(floor); setRoom({ w: floor.clientWidth, h: floor.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom) }); };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(floor); return () => ro.disconnect();
  }, [floor, Boolean(leadPage)]);
  const sizes = [newest, 'Continue', 'All'].map((n) => rows.find(([name]) => name === n)?.[1].length ?? 0) as [number, number, number];
  const wall = room.w ? wallOf(room.w - 24, room.h, sizes[0] + sizes[1] + sizes[2]) : null;
  const shares = wall && sharesOf(wall.cols * wall.rows, wall.cols, sizes);
  /** How many of its cards a shelf shows; with more, its name opens every one of them. */
  const shown = (name: string): number => (shares ? shares[name === 'All' ? 2 : name === 'Continue' ? 1 : 0] : SHELF);
  const box = useRef<HTMLDivElement>(null), played = useRef<PageInfo | undefined>(undefined);
  if (playing) played.current = playing;
  /** The card ringed in the grid laid out for the work just left: its key. */
  const [mark, setMark] = useState<string | null>(null);
  // Shown at once, and again as the covers come back: having been seen, it may stand on another shelf. Not once the person has gone on.
  const told = useRef(false), done = useRef(onShown); done.current = onShown;
  useEffect(() => {
    if (!shows || !awake) return;
    const on = (): void => done.current(true), ways = ['pointerdown', 'keydown', 'wheel'];
    ways.forEach((w) => addEventListener(w, on, true));
    return () => ways.forEach((w) => removeEventListener(w, on, true));
  }, [shows, awake]);
  useEffect(() => {
    if (!shows) { told.current = false; return; }
    if (!awake || !played.current) return;
    // Asked for before anything else, with none here too: the work just left may be their first.
    onShown(told.current); told.current = true;
    // Left before the covers came: it waits for them.
    if (!(covers.length || received.length)) return;
    const to = laidOn(played.current, covers, received.map((p) => p.id), rows.map(([name, list]) => [name, list.map((c) => c.key)] as const), shown);
    if (!to) return;
    const el = box.current?.querySelector<HTMLElement>(`.mscroll [data-key="${CSS.escape(to.cover)}"]`);
    el?.scrollIntoView({ block: 'nearest', inline: 'start' }); el?.focus({ preventScroll: true });
    if (to.laid) { setMark(played.current.id); setLaid(to.cover); } else if (to.open) { setMark(to.cover); setOpen(to.open); }
  }, [shows, awake, covers, received.length]);
  /** Where a list opens at, and its card ringed: the work just left. */
  const marked = (list: Card[]): { list: Card[]; start?: number } => { const i = list.findIndex((c) => c.key === mark); return i < 0 ? { list } : { list: list.map((c, j) => (j === i ? { ...c, on: true } : c)), start: i }; };
  const grid = rows.find(([name, list]) => name === open && list.length > shown(name));
  const cover = laid ? covers.find((c) => c.tr === laid) : undefined;
  /** Mine's tiffins in the order they stand in, for those around the one laid out. */
  const all = [...shelves.recent, ...shelves.going, ...shelves.all];
  const sent = laid === RECEIVED && received.length > 0;
  const over = Boolean(grid || cover || sent || asked !== null);
  // What a grid covers stays as it was left, out of reach: the way back is to the same place.
  const find = works.length > 0 && !over && <button className="mfind tap" type="button" aria-label="Search" onClick={() => setAsked('')}><Find /></button>;
  return <div className="covers" ref={box}>
    {covers.length || given.length ? <div className="mscroll" data-lead={leadPage ? '' : undefined} inert={over}>
      {lead && leadPage && <MineLead key={led} page={leadPage} tr={lead.tr} awake={awake && clear && !over} over={over} onOpen={() => onOpen(leadLine!, leadPage.id, true)} onStood={setStood} onNear={onLead} />}
      <div className="mshelves" ref={setFloor} data-wall={wall ? '' : undefined} style={wall ? { gridTemplateColumns: `repeat(${wall.cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${wall.rows}, minmax(0, ${cardOf(room.w - 24, wall.cols, WALL_UNDER)}px))` } : undefined}>
      {find}
      {rows.map(([name, list]) => { const title = <h2 className="mshelf-name">{list.length > shown(name)
        ? <button className="mshelf-more tap" type="button" aria-label={`${name}, every one`} onClick={() => setOpen(name)}>{name}<Chevron /></button>
        : name}</h2>;
        return <section key={name} className="mshelf" aria-label={name}>{wall
          ? list.slice(0, shown(name)).map(({ day, ...c }, i) => <div key={c.key} className="mwall-card"><div className="mwall-top">{!i && title}{day && <span className="cover-day">{day}</span>}</div><Face c={c} /></div>)
          : <>{title}<div className="mshelf-row">{list.slice(0, shown(name)).map((c) => <Face key={c.key} c={c} />)}</div></>}
        </section>; })}
      </div>
    </div> : <>{asked === null && empty}{find}</>}
    {grid && <Grid name={grid[0]} {...marked(grid[1])} under={Boolean(cover || sent)} awake={awake} here={here} onBack={() => { setOpen(null); setMark(null); }} />}
    {cover && <Laid tr={cover.tr} name={cover.subject} count={cover.count} page={pageOfCover(cover)} known={lineOfCover(cover)} looked={looked} awake={awake} here={here} onOpen={(line, id) => onOpen(line, id, true)} onBack={() => setLaid(null)} beside={{ n: all.filter((c) => c.tr !== cover.tr).length, of: (k) => besideOf(all, cover.tr, k).map(card) }} />}
    {sent && <Grid works name="Received" {...marked(received.map((p) => ({ key: p.id, name: p.title, label: p.title, faces: [faceOf(p, p.title)], go: () => onOpen(received, p.id, false) })))} awake={awake} here={here} onBack={() => { setLaid(null); setMark(null); }} />}
    {asked !== null && <Grid works name="Search" find={{ asked, onAsk: setAsked }} count={hits.length} list={hits.map((p) => ({ key: p.id, name: p.title, label: p.title, faces: [faceOf(p, p.title)], go: () => onOpen(hits, p.id, false) }))} awake={awake} here={here} onBack={() => setAsked(null)} />}
  </div>;
}
