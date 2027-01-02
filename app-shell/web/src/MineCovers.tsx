import { type JSX, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Filter, Found, useSift } from './Filter.js';
import type { Does, Stand } from './stands.js';
import { Bench } from './Bench.js';
import { BIG, benchOf, type BenchAt } from './bench.js';
import { families, frontOf } from './hand.js';
import { type Group, Piles, Small } from './Piles.js';
import { SIDE } from './sidework.js';
import type { Cover, LineNode, MadeFrom, PageInfo, Pile } from './api.js';
import { boardsIn, cardOf, inOrder, laidWall, shelvesOf, WALL_UNDER, wallOf } from './shelves.js';
import { type Ask, type Hears, isOpen, standOf } from './asking.js';
import { nameOf } from './madeby.js';
import { copySoon } from './copy-soon.js';
import { dayName } from './dates.js';
import { type Card, Chevron, Face, Grid } from './CoverGrid.js';
import { Bundle } from './Bundle.js';
import { faceOf } from './badge.js';
import { lineOfCover, pageOfCover } from './mine-open.js';
import { laidOn } from './leave.js';
import { Others, type OtherRow } from './Others.js';
import { everyWork, found } from './find.js';
import { Find } from './icons.js';
import { Ambient } from './Light.js';
import { usePlaying } from './Preview.js';

/*
 * Mine as the tiffins the person keeps: what changed last, large (Piles.tsx; on a wide window the bench, Bench.tsx), then the earlier months or, where
 * their own agent grouped them (group_tiffins, owner 12-25), each group whole in its place. Nothing here is sorted by hand; the line to ask an
 * agent with is one tap away. Under all of it what of others stands here (Others.tsx). The AI that is on one, or that one waits for, stands by its name.
 * What a tap does is what the card shows (owner 12-22: "안 보이는 것들이 너무 많아 … 구분이 좀 이상해"; 40 works stood behind
 * one picture that played one of them): one picture plays it; several pictures are a tiffin of several, and a tap lays all of
 * its chapters out in Mine's place. Of a tiffin begun the picture is the one chapter left off, so it plays; the name under it lays
 * the rest out. A tiffin that is one work in its versions is one picture, the latest, on the others of its line where there are any;
 * its name opens the line, and nothing else stands on that screen.
 * All opens every one as a grid of pages in Mine's place, turned by a button a page or the arrow keys (P1-8, audit 12-21); a
 * group's name opens that group in the same grid (CoverGrid.tsx).
 * A card plays its page while a mouse rests on it, one at a time (Preview.tsx); nothing plays by itself.
 * The glass at the top looks through every work in hand, the Lounge's too (find.ts, review 12-23), in that grid again.
 */
const ASK = 'Group my tiffins on tiffin for me: read them all with my_tiffins, decide yourself which belong together, and put every one in a group with group_tiffins.';
const COPIED_MS = 2400;
const onBig = (f: () => void): (() => void) => { const m = matchMedia(BIG); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
/** The most that lie behind one picture on the wall: each keeps a finger's width. */
const BEHIND = 3;
/** A work this near to being whole on the screen, in px, is not scrolled to. */
const NEAR = 72;

export function MineCovers({ covers, asks, ais, yours, others, made, lounge, looked, stage, playing, shows, onShown, awake, here, clear, onCover, onOpen, onLine, onMore, onChange, onVersion, own, stands, onWhere, onSwitch, empty, begins, first, rows, upload }: {
  /** The work a person with none begins from: its light is the ground then. */ first?: PageInfo | null | undefined;
  covers: Cover[]; /** What they said to works, theirs among them, that is not over. */ asks: readonly Ask[]; /** Their AIs, null until they are read. */ ais: readonly Hears[] | null; /** What others made from theirs, with what is brought in of it (Others.tsx). */ yours: PageInfo[]; made: readonly MadeFrom[]; /** What of others they liked, saved or were sent. */ others: PageInfo[]; /** The Lounge's works, to look through. */ lounge: PageInfo[];
  /** The pages on stage this visit, seen before the server says so. */
  looked: ReadonlySet<string>;
  /** The tiffin playing from Mine: what lies laid out follows it, so closing it leads to where the person is. */
  stage?: string;
  /** The work in Focus, from wherever it was opened; `shows`, opened from no shelf, Mine shows it once Focus is left (leave.ts), and says so: once as it
   * does, for the covers to be asked again, and once it is `done`. */
  playing?: PageInfo; shows: boolean; onShown: (done: boolean) => void;
  /** Mine is the face shown (`here`), and nothing plays over it (`awake`): only then are the keys Mine's. */
  awake: boolean; here: boolean;
  /** Nothing of the app's lies over it (the curtain, a sheet, the profile): a card may play. */
  clear: boolean;
  /** Goes on with a tiffin where it was left. */
  onCover: (cover: Cover, /** Its Play: the whole screen at once, on a phone. */ whole?: boolean) => void;
  /** Plays one chapter along the line it was laid out in; `mine` where that line is a tiffin of Mine's. */
  onOpen: (chapters: PageInfo[], id: string, mine: boolean) => void;
  /** Opens the line of a work, out of where its picture stands. */
  onLine: (page: PageInfo, from: DOMRect) => void;
  /** Something to say to one of theirs, over it. */
  onChange: (c: Cover) => void;
  /** One version of a work of theirs. */
  onVersion: (c: Cover, n: LineNode) => void;
  /** The details of one work. */
  onMore: (id: string) => void;
  /** Their own works with their numbers, for the filter. */
  own: PageInfo[];
  /** Who can open one of theirs, and what sets it to them alone or to everyone. */
  stands: (p: PageInfo) => Stand & { open: boolean }; onWhere: (p: PageInfo, does: Does) => void; /** The one whose switch is up: what is on its way needs no other word there. */ onSwitch: (id: string | null) => void;
  empty?: ReactNode;
  /** In place of `empty`, where the Lounge has a work to begin from (Begins.tsx); on a wide window it is given its place on the bench. */ begins?: (at: BenchAt | null) => ReactNode;
  /** What they played of others, beside a first work that stands alone. */ rows?: ReactNode;
  /** Puts a file of theirs in Mine; none signed out. */
  upload?: ReactNode;
}): JSX.Element {
  const shelves = useMemo(() => shelvesOf(covers), [covers]), boards = useMemo(() => boardsIn(covers), [covers]);
  /** What is laid out as a grid of cards: every one of them, or one board, by its key. */
  const [open, setOpen] = useState<string | null>(null);
  const [laid, setLaid] = useState<string | null>(null);
  /** What is looked for; null while nothing is. */
  const [asked, setAsked] = useState<string | null>(null);
  const works = useMemo(() => everyWork([...[...covers].sort((a, b) => b.latest - a.latest).flatMap((c) => [...(lineOfCover(c) ?? [pageOfCover(c)])].reverse()) as PageInfo[], ...yours, ...others], lounge, new Set(covers.filter((c) => c.own).map((c) => c.tr))), [covers, yours, others, lounge]);
  const hits = useMemo(() => (asked === null ? [] : found(works, asked)), [works, asked]);
  useEffect(() => { if (stage) setLaid((l) => (l && !l.startsWith('of:') ? stage : l)); }, [stage]);
  /** The AI at a tiffin of theirs, or the one it waits for. */
  const aiOn = (c: Cover): Pick<Card, 'ai'> => {
    const ids = new Set([c.id, ...(c.line ?? []).map((p) => p.id)]), a = asks.find((x) => isOpen(x) && (ids.has(x.page) || ids.has(x.as))), name = a && (a.app ?? a.told?.app ?? a.for);
    // What has just come of theirs, or waits for them, stands with the AI it came from.
    const came = asks.find((x) => x.state === 'done' && x.made && ids.has(x.made.page) && (!x.seen || c.yours)) ?? (c.yours ? { app: c.from } : undefined);
    return name ? { ai: { name: nameOf(name), has: standOf(a, ais) } } : came?.app ? { ai: { name: nameOf(came.app), has: 'came' } } : {};
  };
  /** What lies behind the picture of one: the others of its line and the page as it was, or its other chapters, the latest first. */
  const behindOf = (c: Cover): Pile['of'] => (c.lined ? [...(c.pile?.of ?? []), ...(c.was ?? [])] : c.count > 1 ? c.faces.filter((f) => f.id !== c.id) : []).slice(0, BEHIND);
  const card = (c: Cover): Card => ({ key: c.tr, name: c.subject, day: c.spun ? `Spin-off · ${dayName(c.latest)}` : dayName(c.latest), ...(c.yours ? { unseen: true } : {}), ...(c.count > 1
    ? { label: `${c.subject}, ${c.count} chapters`, count: `${c.count}`, faces: [faceOf(frontOf(c), c.subject)], go: () => setLaid(c.tr) }
    : { label: c.spun ? `${c.subject}, a spin-off` : c.subject, faces: [faceOf(c, c.subject)], page: pageOfCover(c), go: () => onCover(c), ...(c.lined ? { lined: true, all: (from) => lineOf(c, from), ...(c.pile ? { pile: c.pile } : {}) } : {}) }) });
  const sentCard = (list: PageInfo[]) => (p: PageInfo): Card => ({ key: p.id, name: p.title, label: p.title, ...(p.sent || p.maker ? { day: p.sent?.name ?? p.maker!.name } : {}), faces: [faceOf(p, p.title)], unseen: p.sent?.fresh ?? false, go: () => onOpen(list, p.id, false) });
  const rowOf = (key: string, name: string, works: PageInfo[]): OtherRow => ({ key, name, works, go: () => setLaid(key), onPlay: (p) => onOpen(works, p.id, false) });
  const given = [rowOf('of:yours', 'Made from yours', yours), rowOf('of:others', 'From others', others)].filter((r) => r.works.length > 0);
  const sift = useSift(covers, own);
  const [floor, setFloor] = useState<HTMLDivElement | null>(null), [room, setRoom] = useState({ w: 0, h: 0, all: 0 });
  useLayoutEffect(() => {
    if (!floor) return;
    // Its padding keeps clear of the header, the line All and the glass stand on, and the home bar; what is inside it is the wall's.
    const read = (): void => { const s = getComputedStyle(floor); setRoom({ w: floor.clientWidth, all: floor.clientHeight, h: floor.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom) }); };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(floor); return () => ro.disconnect();
  }, [floor]);
  const deep = (c: Cover): boolean => behindOf(c).length > 0;
  const wall = room.w ? wallOf(room.w - 24, room.h, covers.reduce((n, c) => n + (deep(c) ? 2 : 1), 0)) : null;
  /** Mine's tiffins in their order: how many works the first screen holds comes of which they are. */
  const { put, rest } = useMemo(() => {
    const lay = (seats: number): ReturnType<typeof laidWall<Cover>> => laidWall(inOrder(shelves, seats), deep, wall?.cols ?? 1, wall?.rows ?? 0);
    return lay(lay(wall?.holds ?? 0).put.length);
  }, [shelves, wall?.cols, wall?.rows]), holds = put.length, kept = useMemo(() => families([...put.map((x) => x.c), ...rest]), [put, rest]), all = [...put.map((x) => x.c), ...rest];
  /** As their cards show them (hand.ts). */
  const fore = useMemo(() => kept.one.map(frontOf), [kept]);
  /** A press on a work of several versions: they come under it, or on a wide screen the work itself, which has them beside it. */
  const lineOf = (c: Cover, from: DOMRect): void => { if (matchMedia(SIDE).matches) onOpen([pageOfCover(c)], c.id, true); else onLine(pageOfCover(kept.top.get(c.tr) ?? c), from); };
  const show = (c: Cover): Card => ({ ...card(c), ...aiOn(c) }), list = all.map(show);
  const more = list.length > holds || boards.length > 0;
  // After what came last each group stands in its place, and its name lays all of it out.
  const whole = (g: (typeof boards)[number]): Cover[] => [...new Set(g.covers.map((c) => covers.find((x) => x.tr === (kept.in.get(c.tr) ?? c.tr)) ?? c))];
  const parts: Group[] = boards.slice(1).map((g) => ({ name: g.name, covers: whole(g).map(frontOf), go: () => setOpen(g.key) }));
  const ofOthers = given.length > 0 && <Others rows={given} made={made} onYours={(id) => { const c = covers.find((x) => x.id === id || (x.line ?? []).some((p) => p.id === id)); if (c) onCover(c); }} />;
  // Asked of the agent they work with, in its own chat: tiffin sorts nothing by itself. Gone once every one stands in a group.
  const [copied, setCopied] = useState<boolean | null>(null);
  useEffect(() => { if (copied === null) return; const t = window.setTimeout(() => setCopied(null), COPIED_MS); return () => clearTimeout(t); }, [copied]);
  const loose = more && covers.some((c) => c.own && !c.group);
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
    if (!(covers.length || given.length)) return;
    const to = laidOn(played.current, covers, given.flatMap((r) => r.works.map((p) => p.id)));
    if (!to) return;
    const el = box.current?.querySelector<HTMLElement>(`.mshelves [data-key="${CSS.escape(sift.found ? to.cover : kept.in.get(to.cover) ?? to.cover)}"]`);
    const y = floor?.scrollTop ?? 0; el?.scrollIntoView({ block: 'nearest', inline: 'start' }); el?.focus({ preventScroll: true });
    // All but there already, on a phone that lies: the few px would only leave half the header over the edge.
    if (floor && Math.abs(floor.scrollTop - y) < NEAR) floor.scrollTop = y;
    if (to.laid) { setMark(played.current.id); setLaid(to.cover); } else if (open || laid) setMark(to.cover);
  }, [shows, awake, covers, yours.length, others.length]);
  /** Put away by the person, by whatever key or button: nothing is laid out for the work just left any more. */
  const putAway = (): void => { setLaid(null); setMark(null); if (shows) done.current(true); };
  /** Where a list opens at, and its card ringed: the work just left. */
  const marked = (list: Card[]): { list: Card[]; start?: number } => { const i = list.findIndex((c) => c.key === mark); return i < 0 ? { list } : { list: list.map((c, j) => (j === i ? { ...c, on: true } : c)), start: i }; };
  const cover = laid ? covers.find((c) => c.tr === laid && !c.lined) : undefined;
  const board = boards.find((g) => g.key === open), grid = board ? { name: board.name, list: whole(board).map(show) } : open === 'all' && more ? { name: 'All', list } : null, sent = given.find((r) => r.key === laid);
  const over = Boolean(grid || cover || sent || asked !== null);
  const plays = usePlaying(awake && !over && clear);
  const big = useSyncExternalStore(onBig, () => matchMedia(BIG).matches), bench = big && !sift.found && (covers.length > 0 || Boolean(begins)) && room.w > 0;
  // The mark, the face and what stands with them go up with the works; the bar stays, and the works show through its glass.
  useEffect(() => {
    const root = document.documentElement, away = (): void => { root.style.removeProperty('--mine-y'); root.style.removeProperty('--mark-y'); root.removeAttribute('data-bench'); };
    if (!floor || !here || over) { away(); return; }
    const read = (): void => {
      root.style.setProperty('--mine-y', `${-Math.min(200, Math.max(0, floor.scrollTop))}px`);
      // The mark stays over the bench as long as the bench does, and goes up with it where what of others stands comes on.
      const shelf = bench ? floor.querySelector<HTMLElement>('.mbench') : null, past = shelf ? floor.scrollTop + floor.clientHeight - shelf.offsetTop - shelf.offsetHeight : 0;
      root.style.setProperty('--mark-y', `${-Math.min(200, Math.max(0, past))}px`);
    };
    root.toggleAttribute('data-bench', bench); read(); floor.addEventListener('scroll', read, { passive: true });
    return () => { floor.removeEventListener('scroll', read); away(); };
  }, [floor, here, over, bench]);
  useEffect(() => { floor?.scrollTo(0, 0); }, [floor, sift.f]);
  const all1 = more && <button className="mshelf-more tap" type="button" aria-label={`All ${list.length}`} onClick={() => setOpen('all')}>All<span className="cover-n">{list.length}</span><Chevron /></button>,
    ask = loose && <button className="mshelf-ask tap" type="button" onClick={() => void copySoon(Promise.resolve(ASK)).then(setCopied)}><span role="status">{copied === null ? 'Ask my agent to group' : copied ? 'Copied' : 'Not copied'}</span></button>;
  // What a grid covers stays as it was left, out of reach: the way back is to the same place.
  const find = works.length > 0 && !over && <button className="mfind tap" type="button" aria-label="Search" onClick={() => setAsked('')}><Find /></button>;
  // The light of the work in front, as the Lounge has it of the one that stands there.
  const ahead = fore[0] ?? (begins && !covers.length ? first ?? undefined : undefined);
  return <div className="covers" data-laid={cover ? '' : undefined} ref={box}>
    <Ambient of={ahead && { id: ahead.id, picture: ahead.cover || undefined, color: ahead.color }} light={document.documentElement.dataset['look'] === 'light'} />
    {covers.length || given.length || begins ? <><div className="mshelves-top" inert={over}>{find}{upload}</div><div className="mshelves" data-bench={bench ? '' : undefined} ref={setFloor} inert={over} data-size={sift.size}>
      {!sift.found && !bench && all1}{!sift.found && !bench && ask}
      {!covers.length ? <>{begins ? begins(bench ? benchOf(room.w, room.all) : null) : empty}{ofOthers}</> : sift.found ? <Found sift={sift} found={sift.found} old={(c) => <Small c={c} card={show(c)} plays={plays} />} /> 
        : bench ? <Bench rows={rows} at={benchOf(room.w, room.all)} covers={fore} groups={parts} others={ofOthers} show={show} plays={plays} asks={asks} own={own} stands={stands} onWhere={onWhere} onSwitch={here ? onSwitch : undefined} onPlay={(c) => onCover(c, true)} onMore={onMore} onChange={onChange} onVersion={onVersion} onChapter={(c, id) => onOpen(lineOfCover(c) ?? [pageOfCover(c)], id, true)} foot={(all1 || ask) && <div className="bench-foot">{all1}{ask}</div>} />
        : <Piles rows={rows} covers={fore} groups={parts} foot={ofOthers} top={kept.top} show={show} all={all.length} plays={plays} asks={asks} own={own} stands={stands} onWhere={onWhere} onSwitch={here ? onSwitch : undefined} onPlay={(c) => onCover(c, true)} onMore={onMore} onVersion={onVersion} />}
    </div></> : <>{asked === null && empty}{find}{!over && upload}</>}
    {!over && here && <Filter sift={sift} away={!awake} />}
    {grid && <Grid key={open} name={grid.name} count={grid.list.length} {...marked(grid.list)} under={Boolean(cover || sent)} awake={awake} here={here} onBack={() => { setOpen(null); setMark(null); }} />}
    {cover && <Bundle tr={cover.tr} name={cover.subject} count={cover.count} page={pageOfCover(cover)} known={lineOfCover(cover)} kind={cover.kind} looked={looked} awake={awake} here={here} onOpen={(line, id) => onOpen(line, id, true)} {...(cover.own ? { onChange: (p: PageInfo) => onChange({ ...cover, id: p.id, title: p.title, color: p.color, ...(p.cover ? { cover: p.cover } : {}) }) } : {})} onBack={putAway} />}
    {sent && <Grid works key={sent.key} name={sent.name} count={sent.works.length} {...marked(sent.works.map(sentCard(sent.works)))} awake={awake} here={here} onBack={putAway} />}
    {asked !== null && <Grid works name="Search" find={{ asked, onAsk: setAsked }} count={hits.length} list={hits.map((p) => ({ key: p.id, name: p.title, label: p.title, faces: [faceOf(p, p.title)], go: () => onOpen(hits, p.id, false) }))} awake={awake} here={here} onBack={() => setAsked(null)} />}
  </div>;
}
