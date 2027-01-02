import type { ReportReason } from './report.js';
import { tintOf } from './initial.js';
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type JSX } from 'react';
import { flushSync } from 'react-dom';
import { reelFrame } from './lent.js';
import { Volume } from './Sound.js';
import { Whole } from './Whole.js';
import { onTake, restWork, takenNow, versionOf, wakeWork } from './inplace.js';
import { cubeAngle, cubeTransform, faceTransform, slotOf, turnTo as cubeTo, type Slot, type Turn } from './cube.js';
import { playTurn } from './cubeplay.js';
import { SPRINGS } from './motion.js';
import { Begins, Rows } from './Begins.js';
import { leadOf, playedOf } from './begins.js';
import { archiveOf, featuredOf, PLAYED, READ, readOf, type Read } from './read.js';
import { pin, pinAsked, pins } from './homescreen.js';
import { forgetKept } from './kept.js';
import { standalone, usePosture, useViewportHeal } from './viewport.js';
import { across, inTalk, keyDoes, stageOf, writing } from './posture.js';
import { isLight, isSolid, paintTop, tintsTop } from './top.js';
import { talkFor, WORDS, stepOr } from './who.js';
import { PinWay } from './PinWay.js';
import { ShareSheet } from './ShareSheet.js';
import { FRONT_MS, pictured, SPLASH_MS, splash } from './splash.js';
import type { Opening } from './opening/open.js';
import { lateIn } from './late.js';
import { shotFor } from './badge.js';
import { asWritten, onWords, playAsWritten, renamed } from './tongue.js';
import { namesNow, onNames, turnedHere } from './translator.js';
import { FRONT, GROUND, groundOf, keepOf, keptOf, LOUNGE, openOn } from './opened.js';
import { quietFor, staleOf } from './release.js';
import { pressedOf } from './turn.js';
import { backOf, startOver, talksKorean } from './talked.js';
import { api, type LineNode, chaptersOf, type Cover, type Sheet, type HermesView, feed, coversNow, mineTiffins, type Marks, type Me, type MadeFrom, type PageInfo , type GoodNews as GoodNewsSaid } from './api.js';
import { Pull } from './Pull.js';
import { listOn } from './pull.js';
import { CardRows, More } from './More.js';
import type { Hand } from './Leaves.js';
import { bringing, forkLabel, forkRefused, forkable, liking } from './fork.js';
import { keyToKeep, pressedKeep, pressKeep } from './tokeep.js';
import { Asking } from './opening/Asking.js';
import { Room } from './opening/Room.js';
import { held as heldReach, hold as holdReach, startTo, wayTo, type Act } from './opening/reach.js';
import { GREET_MS, mayGreet, nobodyIn } from './opening/when.js';
import { Profile } from './Profile.js';
import { Agree } from './Join.js';
import { bornSaid } from './onboard.js';
import { First } from './First.js';
import { Wheels } from './Wheels.js';
import { Tones } from './Tones.js';
import { currentLook } from './look.js';
import { Connect } from './Connect.js';
import { PasteAgent } from './PasteAgent.js';
import { Curtain, type Choice, type CurtainState, type Step, type Turn as Talk } from './Curtain.js';
import { Index, type Which } from './Index.js';
import { Drawer as DrawerSheet } from './Drawer.js';
import { fromHand } from './drawer.js';
import type { Drawer } from '../../src/page/kinds.js';
import type { Kind } from '../../src/page/kinds.js';
import { Header, type Tab } from './Header.js';
import { Notice, type Note } from './Notice.js';
import { goesWith, sentSays } from './lounge-send.js';
import { PhoneAsk, PhoneLit } from './PhoneAsk.js';
import { PageAsk, type PageAskStatus } from './PageAsk.js';
import { admit, closed as closeGate, gateFor, heldPageAsk, holdPageAsk, opened as openGate, proposedOf, sentOf, whoHears, whyNot, type Gate, type HeldPageAsk, type Proposed } from './pageask.js';
import { NOTHING, type Shown } from './phone.js';
import { useLine, withHeld } from './LineStrip.js';
import { TreeOf } from './Tree.js';
import { Pages, type PageAskRequest, type Turner } from './Pages.js';
import { TURNING_KEY, keptTurning, turningOf, type Turning } from './turning.js';
import { endless, lineOfMagazines, oneEach, ROUNDS, followedFirst, magazinesOf, tiffinOf, todayFirst, workOf } from './magazine.js';
import { cardOf, partKey, rowOf, runIn, stoppedAt, throughRun, type Through } from './row.js';
import { extras, Living, StageTalk } from './later.js';
import type { Asked } from './StageTalk.js';
import { aiFor, aisOf, handAt, matesOf, turnOf, wayOf } from './ais.js';
import { dotOf, needsThem, overOf, READ_MS, thingOf } from './over.js';
import { AskBar, KEPT_MS, Pins, type Flip } from './AskLine.js';
import { askMiss, TalkOver, type Went } from './Talk.js';
import { KeepSheet } from './KeepSheet.js';
import { KeepIt, useGuest, useDoor, VisitDoor } from './Guest.js';
import { DOOR, heartsKept, keepHearts, lineKept, keepLine } from './guest.js';
import { lookHad } from './firstlook.js';
import { draftOf, forgetDrafts, keepDraft } from './draft.js';
import { forgetGiven, givenOf, keepGiven } from './given.js';
import { AskList, AskTalk, Waiting } from './AskTalk.js';
import { nameOf } from './madeby.js';
import { allOf, cameOf, handsOf, heldAsk, heldIn, holdAsk, isOpen, lineOf as askLine, nowOf, short, type Ask, type Kept, type Second, type Told } from './asking.js';
import { useApps, useAsks, useTold } from './useAsks.js';
import { useLiving } from './useLiving.js';
import { MineCovers } from './MineCovers.js';
import { Rests } from './Rests.js';
import { copySoon } from './copy-soon.js';
import { UploadButton } from './UploadButton.js';
import { PutUp, refusal, useUpload } from './upload.js';
import { kinOf, shelvesOf } from './shelves.js';
import { barOf, chapterCount, hasChapters, ownsTiffin } from './chaptercount.js';
import { alongTiffin, coverBeside, entryOf, leftOn, lineOfCover, lineWith, pageOfCover, pileIn, standsOn } from './mine-open.js';
import { ChapterSheet } from './ChapterSheet.js';
import { Place, type Beside } from './Place.js';
import { BackTo, useSetBack } from './BackTo.js';
import { useReelTone } from './reeltone.js';
import { Wash, Wings } from './Light.js';
import { WorkView } from './WorkView.js';
import { Heart, Back, Close, Halt, Pen, TouchHand, More as Ellipsis, UpDown, Voice, FullScreen, Wide } from './icons.js';
import { byApp, canFull, stageFrame, useFullScreen, useWhole } from './fullscreen.js';
import { Door } from './Door.js';
import { lastOf, leftOf, stateOf } from './talkplace.js';
import { Camera, type Lens } from './Camera.js';
import { Pause } from './Pause.js';
import { titleParts } from './titleparts.js';
import { feel } from './feel.js';
import { RAIL_OUT_MS, type Tap } from './wave.js';
import { Rail } from './Rail.js';
import { hearingHere, missSaid } from './hearing.js';
import { backCloses } from './opener.js';
import { Comments, drafting } from './Comments.js';
import { addressOf, linkOf, standAddress, loungeAt, titleOf } from './stand.js';
import { homeOf } from './leave.js';
import { arrive, namesPage, type Arrived, type Closed } from './arrive.js';
import { Shut, type Way } from './Shut.js';
import { About } from './About.js';
import { whereSays, type Does, type Stand } from './stands.js';
import { Beside as BesideWork, type Level, type Reach, type RunOf } from './Beside.js';
import { Paid } from './Paid.js';
import { broad } from './Deck.js';
import { useLie } from './useLie.js';
import { usePassTurn } from './useTwain.js';
import { afterFirst, ahead } from './ahead.js';
import { asker, whenBack, without } from './whohere.js';
import { isTwice, type Press as Tapped } from './gestures.js';
import type { Source } from './SourceName.js';
import { Over, shownBefore, Tell, Was, type Came } from './Came.js';
import { SIDE, dresses, goes, boundsOf, laidAt, type Bounds } from './sidework.js';
import { Strip, type Shelf as Bay } from './Strip.js';
import { Reel } from './Reel.js';
import { Library, type Stood } from './Library.js';
import { Maker } from './Maker.js';
import { LOOKED, lookedOf } from './looked.js';
import { Player, playerUp } from './Player.js';
import { clothOver } from './cloth.js';
import { News } from './News.js';
import { GoodNews } from './GoodNews.js';
import { inFront, newsOf as cameBack, type NewsItem } from './news.js';
import { OneAgent } from './OneAgent.js';
import { bringsOne, noneLeft } from './one-agent.js';
import { atEnds, fiveFit, isRowed } from './rowed.js';
import { GL } from './glass.js';
import { isNews, lineOf, sawUsed, SEEN, seenOf, shelfOf, type Shelf } from './strip.js';
import { foldSigs, readOfSigs, seenOfSigs, SIGS, sigsOf, sigsOfDevice, unsent, type Sigs } from './signals.js';
import { arrivalOf, FINISH, LIKE, QUICK, rememberedOf, SAVE, signalAfter, stayOf } from './rank.js';

/** How long a page plays on stage before it is one view (the server's src/page/views.ts VIEWED_AFTER). */
export const VIEWED_AFTER = 2000;
/** How long the rail and ✕ stay in Focus after the tap that brought them (owner 12-21), as a video's controls do. */
export const CHROME_FOR = 3000;
/** How long after the last finger left a game ✕ and ⋯ come back. */
export const HANDS_OFF = 2000;
/** The row takes no press while a finger is down on a game, nor for this long after: it stands off the work, so a thumb that meant it is not kept waiting (rowed.ts). On the element itself, as nothing else is drawn anew for each touch of a game. */
export const ROW_OFF = 280;
let rowOff = 0;
const fingerOn = (on: boolean): void => { const app = document.querySelector('.app'); clearTimeout(rowOff); if (on) app?.setAttribute('data-down', ''); else rowOff = window.setTimeout(() => app?.removeAttribute('data-down'), ROW_OFF); };
/** Someone new is told what tiffin is once (`greets`). */
const GREETED = 'tiffin.greeted', GREET_AFTER = 200;
/** The works that were on the stage here, the last first (seenLast). */
const SEEN_LAST = 'tiffin.seen-last';
/** A page that never says it drew holds them no longer than this. */
const CHROME_WAIT = 15_000;
/** How long Share stands as a check once the link went (P1-3). */
export const SHARED_MS = 1600;
/** The works whose way to the Lounge, or stay in Mine, this device has told of. */
const GOES_TOLD = 'tiffin.goes-told';

/** A page shared as /?p={id} opens on that page. Back from Google, the address says how it went; it is read once. */
const query = new URLSearchParams(location.search);
const sharedPage = query.get('p');
/** A Lounge page to make theirs, asked for before signing in (fork.ts bringing): done once they land signed in. */
const broughtIn = bringing(location.search);
/** A page to like, asked for before signing in (fork.ts liking, P1-17): liked once they land signed in. */
const likedIn = liking(location.search);
/** Where the Lounge stood when it was left or loaded again: it opens there. */
const stoodAt = loungeAt(location.search);
/** An open source project's page asked by its address (/?of=owner/name), where GitHub sends back whoever said it is theirs, with what came of it. */
const ofIn = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.exec(query.get('of') ?? '')?.[0] ?? null, stewardIn = ofIn && query.get('steward');
if (ofIn) history.replaceState(null, '', '/');
/** The key a draft is kept by, held in this browser and out of its address from here on (tokeep.ts). */
const toKeep = keyToKeep(localStorage, sharedPage, query.get('k'));
/** The key a shared link carries (src/page/link.ts): a page in someone's Mine plays only by it. */
const sharedKey = !toKeep.key && /^[0-9a-z]{1,12}\.[A-Za-z0-9_-]{43}$/.test(query.get('k') ?? '') ? query.get('k') : null;
if (toKeep.out) history.replaceState(null, '', addressOf(sharedPage!, 'page'));
/** A link that names a page is asked about at once, before any feed: that page plays first, or the stage says why it does not (arrive.ts). */
const arriving = namesPage(sharedPage) ? arrive(sharedPage, toKeep.key ?? sharedKey) : null;
const arrival = { join: query.get('join') === '1', ok: query.get('auth') === 'ok', /** Known to Google, not let in yet (opening/Asking.tsx). */ ask: query.get('auth') === 'ask', error: query.get('auth_error'), young: query.get('age') === 'no', chatgpt: query.get('chatgpt'), google: query.get('google'), /** Another app's file did not come in (src/connector/filein.ts): why. */ share: query.get('share') };
if (arrival.share || arrival.join || arrival.ok || arrival.ask || arrival.error || arrival.young || arrival.chatgpt || arrival.google) history.replaceState(null, '', sharedPage ? addressOf(sharedPage, 'page', sharedKey) : '/');
/** A Hermes's QR opened the app (src/hermes/gateway.ts): kept ten minutes, so it survives the sign-in on the way (Campsite #361). */
const LINK = 'hermes-link';
{
  const link = query.get('link');
  if (link && /^lk_[A-Za-z0-9_-]{16,40}$/.test(link)) { sessionStorage.setItem(LINK, JSON.stringify({ link, until: Date.now() + 600_000 })); history.replaceState(null, '', '/'); }
}
/** Sent here by an agent that cannot use the pairing line it was given (src/connector/pair.ts): the curtain opens on what needs no line. */
const toAgents = query.has('agents');
if (toAgents) history.replaceState(null, '', '/');
/** A page asked by an open source project's address, not by a work of somebody's. */
const isSource = (of: string): boolean => of.startsWith('https://');
const linkHeld = (): string | null => { try { const h = JSON.parse(sessionStorage.getItem(LINK) ?? 'null') as { link: string; until: number } | null; return h && h.until > Date.now() ? h.link : null; } catch { return null; } };

/** Signing in (opening/SignIn.tsx) is code of its own, brought only to someone who is not signed in. */
const bringSignIn = (): Promise<typeof import('./opening/SignIn.js')> => import('./opening/SignIn.js'), bringReach = (): Promise<typeof import('./opening/Reach.js')> => import('./opening/Reach.js');
/** This may be a first look at tiffin (opening/when.ts): the mark waits to hear who is here, and the sign-in is brought meanwhile. */
/** The lists the app opens on. */
const lists = ahead(() => { const all = { mine: feed('mine'), lounge: feed('lounge'), signals: api.signals() }; for (const p of Object.values(all)) void p.catch(() => undefined); return all; });
const mayBeFirst = mayGreet({ kept: keptOf(localStorage.getItem(LOUNGE)).length > 0 || localStorage.getItem(GREETED) !== null, link: sharedPage !== null || stoodAt !== null || ofIn !== null, errand: toAgents || linkHeld() !== null, back: Object.values(arrival).some(Boolean) });
if (mayBeFirst) void bringSignIn().catch(() => undefined);

/** Back from Google Workspace: what the person is told, once. */
const GOOGLE: Record<string, { title: string; line?: string }> = {
  ok: { title: 'Google connected' },
  REFUSED: { title: 'Google refused tiffin', line: 'Its AI-agent access is not on yet' },
  DENIED: { title: 'Google was not connected' },
  NO_SCOPE: { title: 'Nothing was allowed', line: 'Tick Calendar, Drive or Gmail' },
  WRONG_ACCOUNT: { title: 'That is another Google account', line: 'Use the one you signed in with' },
};

/** Back from GitHub without it: why the project is not theirs here. Turned back by their own hand, nothing is said. */
const STEWARD: Record<string, (of: string) => { title: string; line?: string }> = {
  NOT_STEWARD: (of) => ({ title: 'GitHub says somebody else runs it', line: of }),
  CANNOT_TELL: (of) => ({ title: 'GitHub did not say who runs it', line: of }),
  NOT_PUBLIC: (of) => ({ title: 'GitHub shows no public project there', line: of }),
  COLLECTION: (of) => ({ title: 'It holds many people’s projects', line: of }),
  NO_ANSWER: () => ({ title: 'GitHub did not answer', line: 'Try again in a moment' }),
  STATE_INVALID: () => ({ title: 'That took too long', line: 'Press Yours? again' }),
};

/** Back from OpenAI: what the person is told, once. */
const CHATGPT: Record<string, { title: string; line?: string }> = {
  first: { title: 'ChatGPT connected', line: 'Your agent now runs on your ChatGPT plan' },
  ok: { title: 'ChatGPT connected' },
  DENIED: { title: 'ChatGPT was not connected' },
  NO_PLAN: { title: 'No ChatGPT plan to share', line: 'Your agent stays on tiffin' },
  OFF: { title: 'ChatGPT can’t be connected here yet' },
};
const TALKED = 'tiffin.talked';



/** What Focus plays: a shelf of the Lounge's or the Profile's faces, or one of the settings' (Liked, Favorites); and which page. */
/** The line Focus goes along and the page on stage. */
/** `living`: opened from Living, whose line says what changed. `mine`: opened from a cover in Mine; a turn past the tiffin's end goes on to the cover beside it (mine-open.ts). `from`: the
 *  way it came in by, and what was on stage then: the turn straight back is to that. `coming`: its chapters are on their way. */
const onSize = (f: () => void): (() => void) => { addEventListener('resize', f); return () => removeEventListener('resize', f); };
const sideNow = (): boolean => matchMedia(SIDE).matches, onSide = (f: () => void): (() => void) => { const m = matchMedia(SIDE); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
interface TreeOn { n: number; page: PageInfo; was: { focused: Focused | null; stood: { page: string; version: number } | null; goneBy: (Focused | null)[]; /** Opened from what the work is (About.tsx), with the work it was about. */ about: { pick: { id: string; shelf: Bay['id'] } | null } | null } }
type Focused = { /** Beside its words on a wide screen, or gone from there to the whole screen. */ view?: 'seat' | 'full'; /** Played whole at once from Mine: Back leads there. */ direct?: true; /** An earlier version of a work the reel stands on: Back leaves both. */ over?: true; line: Bay['id'] | PageInfo[]; id: string; mine?: boolean; living?: boolean; from?: { step: 1 | -1; was: Focused }; coming?: boolean; /** It stands in its own frame on the work screen (WorkView.tsx). */ framed?: boolean; /** The whole screen was entered from that frame: Back returns to it. */ fromView?: boolean; /** The hand took it there from its own screen, and leads back to it. */ hand?: true };

/** What scrolls on each of the two places. */
const LISTS = { lounge: ['.strip'], mine: ['.mshelves', '.covers'] } as const;
/** The curtain over a page in Focus has one step, never the talk before it. */
const OVER: Talk[] = [{ step: 'over' }];

export function App(): JSX.Element {
  // The home (owner 2026-12-20, final): the Lounge first, every time, its featured page full screen then big cards; the person's
  // own in their Profile, the cube's other face (cube.ts). Both feeds loaded at once.
  const [mine, setMine] = useState<PageInfo[]>([]);
  // The Lounge as it last came stands at the first draw (opened.ts), but for a link to a page, which plays first (arrive.ts).
  const [lounge, setLounge] = useState<PageInfo[]>(() => (arriving ? [] : openOn(keptOf<PageInfo>(localStorage.getItem(LOUNGE)), sigsOf(localStorage.getItem(SIGS)), readOf(localStorage.getItem(READ)), Date.now()).order));
  // Mine's tiffins, as covers (src/page/chapters.ts): the person's own and the ones they saved.
  const [kept, setCovers] = useState<Cover[]>([]);
  /** Where each tiffin played this visit was left, in hand before the server says so (mine-open.ts leftOn). */
  const [left, setLeft] = useState<ReadonlyMap<string, { chapters: PageInfo[]; id: string }>>(() => new Map());
  const covers = useMemo(() => [...left.values()].reduce((c, l) => leftOn(c, l.chapters, l.id), kept), [kept, left]);
  // A tiffin's chapters side by side, opened from Focus's rail (ChapterSheet.tsx).
  const [sheetOf, setSheetOf] = useState(false);
  /** The versions of a work and its family (Tree.tsx), the last opened on top, each with what stood under it; a work opened from one stands over it. */
  const [trees, setTrees] = useState<readonly TreeOn[]>([]), [treeUnder, setTreeUnder] = useState(false), tree = trees.at(-1), treeUp = Boolean(tree && !treeUnder);
  /** A work opened from a maker's page stands over it. */
  const [makerUnder, setMakerUnder] = useState(false);
  /** The earlier version of the work on stage that they stand on; null, the work as it is. */
  const [stood, setStood] = useState<{ page: string; version: number } | null>(null);
  // Settings kept on this device (Profile.tsx): where the app opens, and whether a page that ended goes on to the next.
  // How a tiffin's pages turn (turning.ts): what this device kept, paper by default.
  const [pageTurn, setPageTurn] = useState<Turning>(() => turningOf(localStorage.getItem(TURNING_KEY)));
  /*
   * The face the cube shows: 'lounge' the Lounge, 'mine' the Profile. The app always opens on the Lounge ("이 앱에 들어오면
   * 무조건 라운지 먼저"). Only the pill turns it (owner 2026-12-20: "위에 버튼 누를때만";
   * a sweep or an overscroll never does, since it kept turning by itself). Restored from before #723: at rest the cube lies
   * flat, a new face brings the 3D back at the old angle and the cube turns a quarter from there, then lies flat again.
   */
  const [tab, setTab] = useState<Slot>('lounge');
  const [drawn, setDrawn] = useState<Slot>(tab);
  const [rest, setRest] = useState(true);
  const [turning, setTurning] = useState(false);
  const CUBE_MS = SPRINGS.cube.ms, cube = useRef<HTMLDivElement>(null), cubeGoes = useRef<Turn | null>(null), cubeAt = useRef<number>(cubeAngle(tab));
  // Said while drawing, so the box and its faces change in one frame: the turn begins with the press.
  if (slotOf(tab) !== slotOf(drawn)) { setDrawn(tab); setRest(false); setTurning(true); }
  // Pressed again on the way, it goes on from the angle and the speed it has.
  useLayoutEffect(() => {
    const to = cubeAngle(drawn);
    if (!turning) { cubeGoes.current = null; cubeAt.current = to; return; }
    const off = !cube.current || matchMedia('(prefers-reduced-motion: reduce)').matches ? undefined : playTurn(cube.current, cubeGoes.current = cubeTo(to, cubeGoes.current, cubeAt.current, performance.now()));
    const t = setTimeout(() => { setTurning(false); setRest(true); }, off ? CUBE_MS + 40 : 0);
    return () => { clearTimeout(t); off?.(); };
  }, [turning, drawn]);
  // What was read in Focus, on this device (read.ts): the Profile's archive, and the Lounge's featured page is the first not yet read. It is taken when the feeds come in, so nothing moves while the person looks.
  const [read, setRead] = useState<Read>(() => readOf(localStorage.getItem(READ)));
  useEffect(() => { localStorage.setItem(READ, JSON.stringify(read)); }, [read]);
  const [plays, setPlays] = useState<Read>(() => readOf(localStorage.getItem(PLAYED)));
  useEffect(() => { localStorage.setItem(PLAYED, JSON.stringify(plays)); }, [plays]);
  const readThen = useRef<Read>(read);
  // Focus (docs/INTERACTION_SPEC.md §1): a card's page with the whole screen, every touch on it its own; ✕, Escape and the system's back lead out to the strip.
  const [focused, setFocused] = useState<Focused | null>(null);
  /** On a wide screen a work from anywhere, and an earlier version, stands beside its words first (Beside.tsx); Play gives it the screen, and Back comes back here. */
  const side = useSyncExternalStore(onSide, sideNow), framedFocus = focused?.view === 'seat', focus = focused !== null && !framedFocus;
  const seat = (f: Focused): void => { goneBy.current = []; setFocused({ ...f, view: 'seat' }); };
  /** The works gone through along their line, each to come back to. */
  const goneBy = useRef<(Focused | null)[]>([]);
  const outOfFocus = (): void => { restWork(); wakeWork(); setFocused((f) => (f?.view === 'full' ? { ...f, view: 'seat', hand: undefined } : null)); };
  // From the press on Back, or on the Lounge or Mine, the work stands, not from the change it brings: the turn is the screen's alone.
  useEffect(() => {
    const down = (e: PointerEvent): void => { if (!(e.target as Element).closest?.('.focus-exit, .view-back, .beside-back, .tabs button')) return; restWork(); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, wakeWork, { once: true, capture: true }); };
    addEventListener('pointerdown', down, true); return () => removeEventListener('pointerdown', down, true);
  }, []);
  /** The work screen: the work in its frame, with what is said and counted around it. */
  /** The work's own screen: the reel in a frame, with the work's words around it (WorkView.tsx). */
  const [viewing, setViewing] = useState(false), viewed = useRef(false), reelBox = useRef<HTMLDivElement>(null);
  /** On a wide screen a work takes the window from the first; turned, it stands upright in the middle (styles.css). */
  const [flat, setFlat] = useState(true);
  const [indexed, setIndexed] = useState<Which | null>(null);
  /** The kind the Lounge is at (src/page/kinds.ts); none, all of it. And the drawer the kinds are in. */
  const [kind, setKind] = useState<Kind | null>(null), [menu, setMenu] = useState(false), [drawer, setDrawer] = useState<Drawer | null>(null);
  /** The works of a kind past those the whole Lounge brings: they stand after it, for as long as the app is open. */
  const further = useRef<PageInfo[]>([]), withPast = (l: PageInfo[]): PageInfo[] => [...l, ...further.current.filter((p) => !l.some((x) => x.id === p.id))];
  /** Focus holds the Lounge's own frame of its page (inplace.ts): the stage is clear over it and the Lounge it stands in is not inert. */
  const taken = useSyncExternalStore(onTake, takenNow) !== null && focus;
  // What this device saw of the person's pages' plays (strip.ts): a card played since is lit.
  const [seen, setSeen] = useState(() => seenOf(localStorage.getItem(SEEN)));
  useEffect(() => { localStorage.setItem(SEEN, JSON.stringify(seen)); }, [seen]);
  // Read and seen marks follow the person (signals.ts): the device keeps a copy, the server the record, each told what the other has.
  const [sigs, setSigs] = useState<Sigs>(() => sigsOf(localStorage.getItem(SIGS)));
  const served = useRef<Sigs | null>(null);
  /** The signals as they stood when the Lounge was last loaded: its order and first work are worked out from these, once. */
  const sigsThen = useRef<Sigs>(sigs);
  /** The work the kept Lounge opened on: the feed's first answer comes in under it (opened.ts). */
  const held = useRef<string | null>(stoodAt ?? sharedPage);
  /** Opened on the kept Lounge, until the first turn: the work on screen comes up from its own colour, not from its picture (styles.css data-opening). */
  const [opening, setOpening] = useState(lounge.length > 0);
  useEffect(() => { localStorage.setItem(SIGS, JSON.stringify(sigs)); }, [sigs]);
  useEffect(() => { setSigs((g) => foldSigs(g, Object.values(sigsOfDevice(read, seen)))); }, [read, seen]);
  // Open, and on which page: 'hermes' is Profile → Hermes, where a Hermes is connected.
  const [profile, setProfile] = useState<boolean | 'hermes'>(false);
  const [curtain, setCurtain] = useState<CurtainState>(toAgents ? 'open' : 'closed');
  /** The hue of the AI that is connected, in the curtain's cloth. */
  const [hue, setHue] = useState<string>();
  // That line is not offered them again until they fold the curtain and open it anew.
  const folded = useRef(false), noLine = toAgents && !(folded.current && curtain === 'open');
  if (curtain === 'closed') folded.current = true;
  /** It came down over the page in Focus, to change it; anything else that opens it is about connecting. */
  const [over, setOver] = useState(false), mayTalkNow = useRef(false), sayNow = useRef<() => void>(() => undefined);
  useViewportHeal();
  const panel = usePosture();
  // The browser's bar follows body's colour (top.ts): repainted when the look, the tone chosen for it or a curtain changes it, never by the page that plays.
  useEffect(() => {
    const paint = (): void => paintTop(document, (b) => getComputedStyle(b).backgroundColor);
    const o = new MutationObserver(paint);
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-look', 'data-tone'] });
    o.observe(document.body, { attributes: true, attributeFilter: ['data-curtain', 'data-signin'] });
    paint();
    return () => o.disconnect();
  }, []);
  // What is under the status bar takes the colour of what is on top there (styles.css, .status-strip).
  useEffect(() => { document.body.toggleAttribute('data-curtain', tintsTop(curtain)); }, [curtain]);
  // The page playing says its colour at the top (bridge, tone): the ground behind it takes it, and what lies over it turns dark on a light one. The top layer does not.
  // It says those at its foot too, under the ✕ and the ⋯: what stands there follows them, and the top's until they are said.
  const footed = useRef(false), toned = useRef(''), staged = useRef(false);
  const tone = useCallback((c: string, at?: 'foot' | 'more') => {
    if (!staged.current) return;
    if (isSolid(c) && (at || !footed.current)) { footed.current = Boolean(at); for (const k of at ? [at] : ['foot', 'more']) document.documentElement.toggleAttribute('data-light-' + k, isLight(c)); }
    // A work says it again and again; on the page's root, said once more, everything is styled anew.
    if (at || c === toned.current) return;
    if (!isSolid(c)) return;
    document.documentElement.style.setProperty('--tone', c); toned.current = c;
    document.documentElement.toggleAttribute('data-light-page', isLight(c));
  }, []);
  const [bottom, setBottom] = useState(0);
  const [turns, setTurns] = useState<Talk[]>([{ step: 'hello' }]);
  // The curtain's language: the person's last words, or the phone's before they said any (talked.ts).
  const ko = talksKorean(turns.findLast((x) => x.answer)?.answer ?? '', navigator.language);
  /** Who is here (whohere.ts); null: not known yet, which is not nobody. `onWho` is what is done with an answer. */
  const [me, setMe] = useState<Me | null>(null), onWho = useRef<(m: Me) => void>(() => undefined), [who] = useState(() => asker(api.me, (m) => onWho.current(m), () => setAsked(true)));
  // Living (living.ts): hermes.tiffin.club alone, for a person signed in. Elsewhere nothing of it is drawn, and nothing asked.
  const agents = Boolean(me?.agents && me.person);
  const living = useLiving(agents, tab === 'living' && !focus && !profile), lives = living.items !== null;
  useEffect(() => { if (!lives) setTab((t) => (t === 'living' ? 'lounge' : t)); }, [lives]);
  /** The sign-in over the app: the first screen, or asked for by something that needs an account (opening/SignIn.tsx); or over a work, on the way to something there (opening/Reach.tsx). */
  const [signing, setSigning] = useState<{ Page: Awaited<ReturnType<typeof bringSignIn>>['default']; first: boolean; /** Where it comes back to. */ to?: string; at?: undefined } | { Page: Awaited<ReturnType<typeof bringReach>>['default'] | typeof KeepSheet; at: { page: PageInfo; act: Act; to: string | null } } | null>(null);
  /** What stands under the mark is not known yet; `settle` says it is. */
  const [unknown, setUnknown] = useState(mayBeFirst), settle = useRef<() => void>(() => undefined);
  // Signed in, the turn kept on the account is the one shown, on this device too (turning.ts keptTurning).
  useEffect(() => {
    // The house's default is shown where neither the account nor this device chose one, and never kept as a choice.
    const t = keptTurning(me?.person?.turn, localStorage.getItem(TURNING_KEY), me?.houseTurn);
    if (me?.person?.turn || localStorage.getItem(TURNING_KEY)) localStorage.setItem(TURNING_KEY, t);
    setPageTurn(t);
  }, [me?.person?.turn, me?.houseTurn]);
  /** A turn picked in the settings: it plays at once, kept on this device, and on the account when signed in. */
  const pickTurn = (t: Turning): void => {
    localStorage.setItem(TURNING_KEY, t); setPageTurn(t);
    if (me?.person) void api.turn(t).then(() => setMe((m) => (m?.person ? { ...m, person: { ...m.person, turn: t } } : m)), () => undefined);
  };
  /** Never opened the curtain on this device before this visit: it shows its hint by its grip (first.ts chromeWords). */
  const [firstVisit] = useState(() => !localStorage.getItem(TALKED));
  // What the person marked, kept on the server (src/marks/marks.ts); the screen moves first, a refusal puts it back.
  const [marks, setMarks] = useState<Marks>({ like: [], favorite: [], report: [] });
  /** The work whose ways to go are open (ShareSheet.tsx). */
  const [sharing, setSharing] = useState<PageInfo | null>(null);
  const [more, setMore] = useState<boolean | 'report' | 'rest'>(false), /** ⋯ opens on what is told of the work. */ [tells, setTells] = useState(false);
  // Whether the comments of the page on stage, or of the card whose rail was up, are open.
  const [said, setSaid] = useState<boolean | 'about'>(false);
  /** Beside the stage (posture.ts) the comments are a column and not a sheet: shut until asked for, and then with whatever
   * work is on stage. 'write': opened by the slash, straight into its field. */
  const [column, setColumn] = useState<false | 'read' | 'write'>(false);
  /** The Lounge's work on stage (InPlace.tsx). */
  const [stand, setStand] = useState<string | null>(null);
  /** The Lounge's work whose rail asked for its comments beside the stage: theirs until the column shuts. */
  const [talked, setTalked] = useState<string | null>(null);
  useEffect(() => { if (!column) setTalked(null); }, [column]);
  /** The work the address brought them back to, until they turn from it; and whether they have turned at all. */
  const stay = useRef(stoodAt ?? sharedPage), firstStand = useRef<string | null>(null), turned = useRef(stoodAt !== null);
  if (stand && firstStand.current === null) firstStand.current = stand;
  if (stand && stand !== firstStand.current) { turned.current = true; stay.current = null; }
  // A maker's page (Maker.tsx), asked by the work whose name was tapped.
  const [maker, setMaker] = useState<string | null>(ofIn && `https://github.com/${ofIn}`), [libStood, setLibStood] = useState<(Stood & { url: string }) | null>(null);
  /** Where what a work is was left for a page over it: Back from that is what it is again. */
  const about0 = useRef<{ pick: typeof pick } | null>(null), fromAbout = (): void => { if (more === true && !side) { about0.current = { pick }; setMore(false); } };
  /** An open source project's own page (Library.tsx): what stands on it in the Lounge. */
  const openSource = (b: Source): void => { fromAbout(); setMakerUnder(false); setMaker(b.url); };
  // When the person last looked at the Lounge, on this device: a work changed since breathes (looked.ts). Read once, then moved on.
  const [since] = useState(() => lookedOf(localStorage.getItem(LOOKED)));
  useEffect(() => { localStorage.setItem(LOOKED, String(Date.now())); }, []);
  /** The Lounge's reel (Reel.tsx): the work it stands on, by its key; none, the grid. */
  const [reel, setReel] = useState<string | null>(null), reelHand = useRef<Hand | null>(null);
  /** The work whose actions are up: the reel's, tapped quickly (its rail, shield.ts), or the grid's, by its dots (the menu). */
  /** Their own page, opened from the settings: Back leads there. */
  const fromSet = useRef<string | null>(null);
  const [pick, setPick] = useState<{ id: string; shelf: Bay['id'] } | null>(null);
  const [railUp, setRailUp] = useState(false);
  /** Where the quick tap was: the rail rises in its ripple's order (wave.ts). */
  const [tap, setTap] = useState<Tap | null>(null);
  /** The rail has left the screen: put away, it takes RAIL_OUT_MS to go, still on its page (12-23: it went in one frame). */
  const [railGone, setRailGone] = useState(true);
  useEffect(() => {
    if (railUp) { setRailGone(false); return; }
    const t = window.setTimeout(() => setRailGone(true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : RAIL_OUT_MS);
    return () => clearTimeout(t);
  }, [railUp]);
  const railOn = railUp || !railGone;
  useEffect(() => { if (!more && !railOn && !said) setPick(null); }, [more, railOn, said]);
  /** A quick tap: the work's rail comes up with three heavy beats (feel.ts), and the same tap again puts it away. */
  const [titled, setTitled] = useState(0);
  /** Under the row (rowed.ts) nothing comes over a work by itself: its name does as a tap calls it, and goes as it always has. */
  const [called, setCalled] = useState<string | null>(null);
  /** The name leaves as the buttons draw down, where it came with them big; sooner where it was turned to. Set once, as it arrives. */
  const nameAway = useCallback((el: HTMLButtonElement | null): void => { if (el) el.style.animationDelay = el.closest('.app')?.hasAttribute('data-small') ? '2400ms' : '3200ms'; }, []);
  const once = useRef<(Tapped & { small: boolean }) | null>(null), [heart, setHeart] = useState<{ x: number; y: number; n: number } | null>(null);
  /** Two quick presses, or L: a like, seen where the finger was. They never take one back. */
  const hearts = (x: number, y: number): void => { const p = reelPage; if (!p) return; setHeart((h) => ({ x, y, n: (h?.n ?? 0) + 1 })); if (!marks.like.includes(p.id)) mark('like', true, p); };
  const tapped = (id: string, at?: Tap): void => {
    // A finger's short tap is the controls' size; the work's rail is by its name, and by the keys.
    // The first of two goes ahead at once; the second, in the same place, is a like, and leaves the controls as they were before both.
    if (at && !(railUp && pick?.id === id)) {
      const now = { id, at: [at.x, at.y] as const, t: performance.now() }, was = once.current;
      if (isTwice(was, now)) { once.current = null; setSmall(was!.small); setCalled(null); hearts(at.x, at.y); return; }
      once.current = { ...now, small }; setSmall((s) => !s); setTitled((n) => n + 1); setCalled(id); return;
    }
    if (railUp && pick?.id === id) { setRailUp(false); return; }
    // On a phone that lies there is no height for the rail: its own screen has all of it, beside the work.
    if (reel !== null && atEnds(innerWidth, innerHeight)) { setCalled(null); setViewing(true); return; }
    setPick({ id, shelf: 'lounge' }); setTap(at ?? null); setCalled(null); setRailUp(true); feel('rail');
  };
  /** The reel, on a work: its screen first, or the whole one at once; `from`, the works of the list it lies in. What is opened out of a series goes through it. */
  const openReel = (key: string, seen: boolean, from: PageInfo[] | null = null): void => {
    const p = from ? from.find((x) => x.id === key) : endlessMags.filter((m) => m.key === key).map((m) => workOf(m))[0], tr = p && tiffinOf(p);
    viewed.current = false; setRow(from); setRun(p && partsOf(tr).length > 1 ? { key, on: p.id, tr: tr! } : null); setFocused(null); setViewing(seen); setReel(key);
  };
  /** A work of a branch, played as a picture of the Lounge is: a push goes along the branch, then the Lounge. */
  const playGrown = (ids: string[], id: string): Promise<void> | void => {
    const first = ids.flatMap((x) => lounge.find((p) => p.id === x) ?? []);
    if (first.some((p) => p.id === id)) openReel(id, false, [...first, ...lounge.filter((p) => !first.includes(p))]);
    else return fromTree(id, null, true);
  };
  /** A list's works in the order they stand on the screen, the one pressed among them. */
  const worksIn = (cards: string, p: PageInfo): PageInfo[] => {
    const ids = [...document.querySelectorAll<HTMLElement>(cards)].filter((e) => e.offsetParent).map((e) => e.dataset['key'] ?? e.dataset['page']!), all = ids.flatMap((k) => { const c = covers.find((x) => x.tr === k); return c ? [pageOfCover(c)] : [mine.find((x) => x.id === k) ?? lounge.find((x) => x.id === k) ?? (k === p.id ? p : [])].flat(); });
    const works = [...new Map(all.map((x) => [x.id, x])).values()]; return works.some((x) => x.id === p.id) ? works : [p];
  };
  /** The reel stands on another work: where a button turned it, the rail stays, now that work's. */
  const reelAt = (key: string): void => { if (key !== reel && reel !== null) setSmall(matchMedia('(max-width: 599px)').matches); setReel(key); const m = reelMags.find((x) => x.key === key); if (m && railUp) setPick({ id: workOf(m).id, shelf: 'lounge' }); };
  // The rail goes away with a touch anywhere but on it, the work's place or the work itself, a turn, or Escape.
  useEffect(() => {
    if (!railUp) return;
    const away = (e: Event): void => {
      const el = e.target as Element | null;
      if (el?.closest?.('.rail, .place, .back-to') || (pick && el?.closest?.(`.card[data-page="${pick.id}"]`))) return;
      setRailUp(false);
    };
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') setRailUp(false); };
    addEventListener('pointerdown', away, true); addEventListener('keydown', key);
    return () => { removeEventListener('pointerdown', away, true); removeEventListener('keydown', key); };
  }, [railUp, pick?.id]);
  useEffect(() => { if (focused || more || said) setRailUp(false); }, [focused !== null, more, said]);
  useEffect(() => { setRailUp(false); }, [tab, reel === null]);
  useEffect(() => { if (tab !== 'lounge') setReel(null); }, [tab]);
  // Each page's comment count as the person has left it (the feed's count is older).
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Note[]>([]);
  const [flip, setFlip] = useState(0);
  // The pages that have a back, and whether each shows it (the bridge's 'face'): only they are offered Turn over.
  const [faces, setFaces] = useState<ReadonlyMap<string, boolean>>(() => new Map());
  // Turn over's pressed state, held while a turn is in the air (turn.ts pressedOf, #469).
  const [spun, setSpun] = useState<boolean | null>(null);
  // The person's own Hermes (src/hermes/gateway.ts): its seats, and a QR waiting for their yes.
  const [hermes, setHermes] = useState<HermesView | null>(null);
  const [linking, setLinking] = useState<{ link: string; host: string; code: string } | null>(null);
  const notify = useCallback((n: Omit<Note, 'id'>) => setNotes((q) => [...q, { ...n, id: Date.now() + Math.random() }]), []);

  // A link that names a page: it plays as soon as it is answered, and no feed is asked until it has drawn, so no other page plays first (owner 12-18)
  // nor takes the phone's net and its one thread from it as it opens.
  // Someone else's stands on the Lounge's shelf, the person's own in Mine, and it opens in Focus; one that does not open shuts the stage and says why.
  const [landed, setLanded] = useState(arriving === null);
  const [closed, setClosed] = useState<Closed | null>(null);
  /** The page the address names, until the strip has it and it is opened. */
  const wanted = useRef<string | null>(sharedPage);
  /** The page opened from no shelf (a link, a reload, the Profile's journal): it leads out to where it lives (leave.ts). */
  const shelfless = useRef<string | null>(sharedPage);
  /** Mine is to show the work on stage once Focus is left (MineCovers.tsx). */
  const [shows, setShows] = useState(false);
  /** The page a link named that no feed brings (someone else's, sent by its link; an older one of the person's): it stands on its shelf. */
  const named = useRef<{ page: PageInfo; own: boolean } | null>(null);
  /** How it was opened, until the lists are in: gone on from it or left by then, they put nothing back. */
  const early = useRef<Focused | null>(null);
  const arrived = useCallback((a: Arrived): void => {
    // With no answer the page is still wanted, and no feed is asked: nothing else plays in its place.
    if (!('page' in a)) { setClosed(a.closed); if (a.closed === 'unanswered') return; wanted.current = null; setLanded(true); return; }
    // It stands on its shelf alone until the lists are in, and is put on the one it lives on then (`loaded`, below).
    named.current = { page: a.page, own: a.own }; setClosed(null); (a.own ? setMine : setLounge)([a.page]); setFocused(early.current = { line: a.own ? 'uploads' : 'lounge', id: a.page.id });
  }, []);
  // The lists come a moment after it plays, or once it is left.
  const playsNow = useRef(false);
  useEffect(() => {
    if (landed || !early.current) return;
    if (focus) return afterFirst(() => setLanded(true), () => playsNow.current);
    if (named.current?.own) atHome();
    setLanded(true);
  }, [landed, focus]);
  useEffect(() => { void arriving?.then(arrived); }, []);
  /** The page is being asked for again: by a press on its place, or by itself as the network or the person comes back. */
  const [asking, setAsking] = useState(false);
  const shutNow = useRef(closed); shutNow.current = closed;
  const askAgain = useCallback((): void => {
    setAsking(true);
    // They may have gone on to the Lounge meanwhile: then it stays theirs.
    void arrive(sharedPage!, toKeep.key ?? sharedKey).then((a) => { setAsking(false); if (shutNow.current === 'unanswered') arrived(a); });
  }, []);
  useEffect(() => {
    if (closed !== 'unanswered' || asking) return;
    const back = (): void => { if (!document.hidden) askAgain(); };
    addEventListener('online', back); document.addEventListener('visibilitychange', back);
    return () => { removeEventListener('online', back); document.removeEventListener('visibilitychange', back); };
  }, [closed, asking]);
  /** Signed out on a private page's link: one sign-in, then joining or Google sends the person back to that page (src/account/auth.ts `then`). */
  const wayBack = (m: { google: boolean; test: boolean }, id: string): Way | undefined => {
    const then = addressOf(id, 'page');
    if (m.google) return { href: '/auth/google/start?then=' + encodeURIComponent(then) };
    if (m.test) return { onTap: () => { void api.testIn(then).then(async () => { await who.anew(); setTurns([{ step: 'born' }]); setCurtain('open'); }); } };
    return undefined;
  };
  /** Out of a shut stage: the address names no page any more. */
  const unshut = (): void => { setClosed(null); wanted.current = null; setLanded(true); history.replaceState(null, '', '/'); };
  const toLounge = (): void => { unshut(); setTab('lounge'); };
  // Both shelves, asked again when who is signed in changes or something moved (a save, a send to the Lounge, an undo).
  const [fresh, setFresh] = useState(0);
  /** Pulled down (pull.ts): who waits for the lists to be in again. Meanwhile what is shown stands, also where they do not come. */
  const renewing = useRef<(() => void)[]>([]), pullsOn = useRef<Record<'lounge' | 'mine', { renew: () => boolean } | null>>({ lounge: null, mine: null });
  const renewed = (): Promise<unknown> => Promise.race([Promise.all([me ? undefined : who.now(), new Promise<void>((r) => { renewing.current.push(r); setFresh((f) => f + 1); }), me?.person ? coversNow().then((c) => { if (c) setCovers(c); }) : undefined]), new Promise((r) => { setTimeout(r, 15_000); })]);
  useEffect(() => {
    const was = served.current;
    if (!was || !me?.person) return;
    const list = unsent(sigs, was);
    if (!list.length) return;
    const t = setTimeout(() => { void api.sendSignals(list).then((ok) => { if (ok && served.current) served.current = foldSigs(served.current, list.slice(0, 50)); }); }, 1200);
    return () => clearTimeout(t);
  }, [sigs, me?.person?.email]);
  const [loaded, setLoaded] = useState(false);
  const drawerRead = (): void => { void api.drawer().then(setDrawer, () => undefined); };
  useEffect(() => { if (!kind) return; let on = true; void feed('lounge', kind).then((ps) => { if (!on) return; further.current = [...new Map([...further.current, ...ps].map((p) => [p.id, p])).values()]; setLounge(withPast); }, () => undefined); return () => { on = false; }; }, [kind]);
  /** The feed has answered once; the first work on screen now. */
  const answered = useRef(false), featuredNow = useRef<string | undefined>(undefined);
  // The feeds are shown once it is known who is here, and are asked for with that, once (P1-12, audit 12-21): they are the same person's by their session.
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    // At a first look the way in is drawn first, and the Lounge under it once that stands: the list is in by then.
    if (!landed || !asked || unknown) return;
    let on = true; const was = lists.take();
    void Promise.all([me?.person ? (was?.mine ?? feed('mine')).catch(() => null) : Promise.resolve([]), (was?.lounge ?? feed('lounge')).catch(() => null), me?.person ? was?.signals ?? api.signals() : Promise.resolve(null)]).then(async ([m, l, g]) => {
      if (!on) return;
      // The feed brings the newest of the Lounge: an older one the address names is asked for by itself, and stood on.
      if (l && !named.current && namesPage(stoodAt) && stay.current === stoodAt && ![...l, ...m ?? []].some((p) => p.id === stoodAt)) {
        const a = await arrive(stoodAt, null); if (!on) return;
        if ('page' in a) named.current = { page: { ...a.page, lounge: true }, own: a.own }; else { location.replace(addressOf(stoodAt, 'page')); return; }
      }
      let mine_ = sigsOf(localStorage.getItem(SIGS));
      if (g) {
        // What another device read or saw is read and seen here too, before the Lounge picks what it shows first.
        const all = foldSigs(foldSigs(sigsOfDevice(readOf(localStorage.getItem(READ)), seenOf(localStorage.getItem(SEEN))), Object.values(sigsOf(localStorage.getItem(SIGS)))), g);
        localStorage.setItem(READ, JSON.stringify(readOfSigs(readOf(localStorage.getItem(READ)), all)));
        setRead((r) => readOfSigs(r, all)); setSeen((x) => seenOfSigs(x, all)); setSigs(all); mine_ = all;
        served.current = foldSigs({}, g);
      } else served.current = null;
      if (!m || !l) notify({ title: 'Pages did not load', line: 'Pull down to try again' });
      const n = named.current, stand = (ps: PageInfo[], own: boolean): PageInfo[] => (n && n.own === own && !ps.some((p) => p.id === n.page.id) ? [n.page, ...ps] : ps);
      readThen.current = readOf(localStorage.getItem(READ));
      // The Lounge in this person's own order, worked out here once a load (rank.ts), so it never reshuffles under them.
      const now = Date.now(), opens = l && openOn(l, mine_, readThen.current, now), ordered = opens && opens.order;
      // Its picture is asked for before the cards are drawn, whose names ask for their letters.
      if (!answered.current && !featuredNow.current) void pictured(opens?.first?.cover && shotFor(opens.first.cover));
      held.current = stay.current ?? (answered.current ? null : featuredNow.current ?? null); answered.current = true;
      if (l) localStorage.setItem(LOUNGE, keepOf(l));
      sigsThen.current = mine_;
      const pulledNow = renewing.current.splice(0); setMine((was) => stand(m ?? (pulledNow.length ? was : []), true)); setLounge((was) => withPast(stand(ordered ?? was, false))); setLoaded(true); drawerRead(); pulledNow.forEach((r) => r());
    });
    return () => { on = false; };
  }, [landed, fresh, asked, unknown, me?.person?.email]);
  useEffect(() => { if (!focus) setSheetOf(false); }, [focus]);
  // Mine's covers come again each time Mine is turned to, and once the pages have loaded (a save from the sheet shows there).
  useEffect(() => { if (!loaded) return; let on = true; void mineTiffins().then((c) => { if (on) setCovers(c); }); return () => { on = false; }; }, [loaded, tab, sheetOf, me?.person?.email]);
  const line = useMemo(() => lineOf(mine, lounge), [mine, lounge]);
  // The Lounge: its featured page (the first not yet read), then all of it in big cards. The Profile: what the person uploaded,
  // what they saved from the Lounge, and what they have read.
  // The first work, prepared for them (rank.ts arrivalOf): the one they left unfinished within 45 minutes, else their best fit now.
  const featured = useMemo(() => lounge.find((p) => p.id === held.current) ?? arrivalOf(lounge, sigsThen.current, readThen.current, Date.now())?.page ?? featuredOf(lounge, readThen.current), [lounge]);
  featuredNow.current = featured?.id;
  // The Lounge as magazines (magazine.ts, owner 12-20): each tiffin's chapters together, the prepared work's tiffin first,
  // without an end; Focus goes along the first round, a tiffin's chapters in turn.
  // A followed maker's unread works come next (CONTEXT.md Follow).
  const magazines = useMemo(() => todayFirst(followedFirst(magazinesOf(lounge, readThen.current, featured?.id), readThen.current, featured?.id), readThen.current, Date.now(), featured?.id), [lounge, featured]);
  /** Where the person stopped in each series, by its tiffin: its card stands there. */
  const [stops, setStops] = useState<ReadonlyMap<string, string>>(() => new Map());
  /** What the Lounge shows: all of it, or the works of the kind it is at, in the same order. */
  const kinded = useMemo(() => (kind ? magazinesOf(lounge.filter((p) => p.kinds?.includes(kind)), readThen.current) : magazines), [magazines, kind]), lead = kind ? undefined : featured?.id;
  const endlessMags = useMemo(() => endless(stoppedAt(kinded, stops), ROUNDS, stoppedAt(oneEach(kinded, lead), stops)), [kinded, stops]);
  /** What the reel goes along (row.ts): the works of the list it was opened from, else the Lounge; and the series it goes through. */
  const [row, setRow] = useState<PageInfo[] | null>(null), [run, setRun] = useState<(Through & { tr: string }) | null>(null);
  const freshOf = (p: PageInfo): PageInfo => mine.find((x) => x.id === p.id) ?? lounge.find((x) => x.id === p.id) ?? p;
  /** The series a work is a part of, as this person may open it. */
  const partsOf = (tr: string | undefined): readonly PageInfo[] => {
    if (!tr) return [];
    const own = mine.filter((p) => p.tr === tr && !p.kept), of = own.length ? left.get(tr)?.chapters ?? [...own].sort((a, b) => (a.made ?? 0) - (b.made ?? 0)) : magazines.find((m) => m.tr === tr)?.chapters ?? [];
    return runIn(of.map(freshOf));
  };
  /** The Lounge as the reel goes along it. The work looked at stays where it is until it is left, though the Lounge has none of it any more. */
  const loungeRow = useRef(endlessMags), loungeAlong = useMemo(() => {
    const on = reel === null || row ? undefined : loungeRow.current.find((m) => m.key === cardOf(reel)), then = on && endlessMags.find((m) => m.key === on.key);
    if (!on || (then && workOf(then).id === workOf(on).id)) loungeRow.current = endlessMags;
    return loungeRow.current;
  }, [endlessMags, reel, row]);
  const reelMags = useMemo(() => throughRun(row ? rowOf(row.map(freshOf)) : loungeAlong, run, partsOf(run?.tr)), [row, run, loungeAlong, mine, lounge, left]);
  const shelves = useMemo<Bay[]>(() => [{ id: 'lounge', pages: lineOfMagazines(magazines) }], [magazines]);
  // Their uploads read as the Lounge does (review 12-23: a series' 02 stood before its 01): the tiffin added to last first, each one's chapters first to latest.
  const mineShelves = useMemo<Bay[]>(() => [{ id: 'uploads', label: 'Uploads', pages: lineOfMagazines(magazinesOf(mine.filter((p) => !p.kept))) }, { id: 'saved', label: 'Saved', pages: mine.filter((p) => p.kept && !p.key) }, { id: 'shared', label: 'Shared with you', pages: mine.filter((p) => p.kept && p.key) }, { id: 'read', label: 'Read', pages: archiveOf(line, read) }, { id: 'remembered', label: 'Remembered', pages: rememberedOf(line, sigs, Date.now()) }], [mine, line, read, sigs]);
  /** Mine under Focus, at once and unseen, to show the work on stage when it is left. */
  const atHome = (): void => { setTab('mine'); setDrawn('mine'); setShows(true); };
  /** The shelf a page stands on, for Focus to go along. */
  const bayOf = (id: string): Bay['id'] => (lounge.some((p) => p.id === id) ? 'lounge' : mine.some((p) => p.id === id && p.kept) ? (mine.some((p) => p.id === id && p.key) ? 'shared' : 'saved') : 'uploads');
  /** The shelf a page asked for by its id goes along. Opened from no shelf, it is one of the face it lives on, and that face is under it. */
  const shelfOfOpened = (id: string): Bay['id'] => {
    // One a link brought that no feed holds only stands in for the Lounge's: it lives in Mine where they kept it.
    if (shelfless.current !== id) return bayOf(id);
    shelfless.current = null;
    const it = mine.find((p) => p.id === id), own = Boolean(it && !it.kept);
    if (homeOf({ own, lounge: lounge.some((p) => p.id === id && p !== named.current?.page), kept: Boolean(it) }) === 'lounge') return 'lounge';
    atHome();
    return own ? 'uploads' : it?.key ? 'shared' : 'saved';
  };
  // The page a link or a reload names opens in Focus once the strip has it; where the app opens on the Lounge, the strip starts there.
  useEffect(() => {
    if (!loaded) return;
    const want = wanted.current;
    const first = early.current; early.current = null;
    // Left already, it is only shown on the shelf it lives on; on its own screen by now, it goes along that shelf.
    if (want && first?.id === want && focused !== first) { wanted.current = null; if (!focused) shelfOfOpened(want); else if (focused.id === want) { const on = shelfOfOpened(want); setFocused((f) => f && { ...f, line: on }); } return; }
    if (want) { wanted.current = null; if (line.some((p) => p.id === want)) setFocused({ line: shelfOfOpened(want), id: want }); else { notify({ title: 'That page is gone' }); lift.current?.now(); } return; }
    lift.current?.after(pictured(featured?.cover && shotFor(featured.cover)));
  }, [loaded]);

  // Where the curtain goes forward: the answer shown (if any), then the next step.
  const advance = (answer: string | undefined, go: string): void => setTurns((t) => [...t.map((x, i) => (i === t.length - 1 ? { ...x, answer } : x)), { step: go }]);
  const begin = (step: string, open = true): void => { setTurns((t) => startOver(t, { step: stepOr(step, (x) => x in steps, Boolean(me?.person)) })); setOver(false); if (!open) return; if (step === 'hello' && !me) { void who.now().then((m) => { if (m && !m.person) beginNow.current(step); }); return; } if (step === 'hello' && (me?.google || me?.test)) signIn(); else setCurtain('open'); };
  /** Pressed before it is known who is here: the sign-in comes only once it is known that nobody is. */
  const beginNow = useRef(begin); beginNow.current = begin;
  /** Signing in has a screen of its own; where its code does not come (a lost connection), the curtain has the same button. */
  const signIn = (to?: string): void => { setCurtain('closed'); void bringSignIn().then((m) => setSigning({ Page: m.default, first: false, ...(to ? { to } : {}) }), () => setCurtain('open')); };
  /**
   * Signed out, something is reached for at a work (opening/reach.ts): the sign-in stands over it, and comes back to it with that done.
   * False where there is nothing to ask: they are in, or it is not known yet, or there is no way in.
   */
  const reach = (act: Act, p: PageInfo | undefined): boolean => {
    if (!p || !me || me.person || !(me.google || me.test)) return false;
    const to = wayTo(act, p.id, p.key ?? (p.id === sharedPage ? sharedKey : null));
    setCurtain('closed'); setMore(false); setSaid(false); holdReach(sessionStorage, p.id, act);
    // What they made plays on: only a sheet comes up over it.
    if (act === 'save' && p.draft) { setSigning({ Page: KeepSheet, at: { page: p, act, to } }); return true; }
    void bringReach().then((m) => setSigning({ Page: m.default, at: { page: p.draft && !p.cover && lookHad(p.id) ? { ...p, cover: lookHad(p.id)! } : p, act, to } }), () => begin('hello'));
    return true;
  };
  /** Left, nothing is done for them later; what they had said is in the line again (draft.ts). */
  const unsign = (): void => { setSigning(null); holdPageAsk(sessionStorage, null); heldAsk(sessionStorage); heldReach(sessionStorage, null); };
  // Its code comes while they look at a work, so that the press is answered at once.
  useEffect(() => { if (!focus || !me || me.person) return; const t = window.setTimeout(() => void bringReach().catch(() => undefined), 1500); return () => window.clearTimeout(t); }, [focus, me !== null, Boolean(me?.person)]);
  /** Someone a link brought watches with no account; what is told of a work, and what is said under it, is on the sign-in's other side. */
  const guestAsks = (act: Act, p: PageInfo | undefined): boolean => sharedPage !== null && reach(act, p);
  /** Joined: the curtain did what it opened for, so it goes and the work they came from is there; connecting an agent is the header's own button. */
  const joined = (): void => { begin('home', false); setCurtain('closed'); };
  // Signed out (or never in), the curtain does not stay on a step for a person: it goes back to the start, where Google is.
  useEffect(() => {
    if (!me) return;
    const at = turns[turns.length - 1]?.step ?? 'hello';
    if (talkFor(at, Boolean(me.person)) !== at) setTurns([{ step: 'hello' }]);
  }, [me?.person, turns]);

  /*
   * The curtain is the connection screen (owner 2026-12-19, PRODUCT.md "No agent of our own"): signed in, it is the line to paste to any agent
   * (PasteAgent.tsx) over the dial of agents that turns on its own (Connect.tsx, owner 2026-12-20: the turning picture over the list). Before that it holds only what an account needs: Google (or the
   * test sign-in), the birth date (theirs to skip), the agreement, and in the dark look its tone. Each answer is a tap or a
   * roll, never a form to fill; every step has the way back at the curtain's top left.
   */
  const steps = useMemo<Record<string, Step>>(() => {
    const signIn: Choice[] = me?.google ? [{ label: 'Continue with Google', kind: 'solid', icon: 'google', href: startTo(null) }]
      : me?.test ? [{ label: 'Continue as a test person', kind: 'solid', go: 'test' }] : [];
    return {
      hello: { lines: [], choices: signIn, body: <Connect /> },
      test: { lines: ['One moment.'] },
      born: {
        lines: [WORDS.born],
        body: <Wheels onDone={async (b) => { const r = await api.age(b); await who.anew(); advance(bornSaid(b), r.ok ? 'agree' : 'young'); }} onSkip={() => advance('Skip', 'agree')} />,
      },
      young: { lines: ['Accounts open at a later age where you are.', 'The pages are still yours to watch.'], choices: [{ label: 'Keep watching', kind: 'quiet', fold: true }] },
      agree: {
        lines: [],
        body: <Agree onAgree={async () => { const r = await api.join(false); if (!r.ok) { begin('hello'); return; } if (r.then) { location.assign(r.then); return; } await who.anew(); if (currentLook() === 'dark') advance('Agreed', 'tone'); else joined(); }} />,
      },
      // Its tone, chosen right after the yes: the curtain the person stands in changes as they tap. The light look has none to choose.
      tone: { lines: ['Which tone for your tiffin?'], body: <Tones />, choices: [{ label: 'Keep this', kind: 'solid', go: 'home' }] },
      // Signed in, an agent the dial does not name joins here too, by a pasted line. Signed out there is no one to make a code for.
      // Under the Profile it is out of sight as when folded: a code made there takes the place of the one here (src/connector/pair.ts makePair).
      home: { lines: [], body: me?.person && !noLine ? <PasteAgent on={curtain === 'open' && !profile}><Connect bare onHue={setHue} /></PasteAgent> : <Connect onHue={setHue} /> },
    };
  }, [me, curtain, profile]);
  // What the person's account runs on is asked once someone is signed in (Profile's plan).
  // What only the agent version shows is fetched as soon as it is known to be one, so it is there when it is opened.
  useEffect(() => { if (agents) void extras(); }, [agents]);
  useEffect(() => { if (agents) void api.hermes().then(setHermes); else setHermes(null); }, [agents, me?.person?.email, curtain]);
  // A QR waiting for a yes is asked first, once someone is signed in.
  useEffect(() => {
    const link = linkHeld();
    if (!me?.person || !link) return;
    sessionStorage.removeItem(LINK);
    void api.hermesLink(link).then((r) => { if (r) { setLinking({ link, ...r }); setProfile('hermes'); } else notify({ title: 'That QR has expired' }); });
  }, [me?.person?.email]);
  /** Their marks are read: what they came back for is marked after that, or the answer would take it off the screen again. */
  const [marksIn, setMarksIn] = useState(false);
  useEffect(() => { if (me?.person) void api.marks().then(setMarks, () => undefined).then(() => setMarksIn(true)); else setMarks({ like: [], favorite: [], report: [] }); }, [me?.person?.email]);

  const arrivedAs = useRef(false);
  onWho.current = (m) => {
    setMe((was) => (JSON.stringify(was) === JSON.stringify(m) ? was : m)); setAsked(true);
    // What brought them is seen to once, with the first answer.
    if (arrivedAs.current) return;
    arrivedAs.current = true;
    if (mayBeFirst && nobodyIn(m)) { void bringSignIn().then((x) => { if (!lift.current?.gone()) setSigning({ Page: x.default, first: true }); }, () => settle.current()); return; }
    settle.current();
    if (arrival.young || m.age === 'no' && m.joining === null && arrival.join) { begin('young'); return; }
    if ((arrival.join || m.joining) && !m.person) { begin(m.age === 'ok' ? 'agree' : 'born'); return; }
    // Back from Google and not let in yet; or let in since they asked, with the one step left.
    if (m.asking && !m.person && (arrival.ask || m.asking.state === 'approved' && sharedPage === null)) { begin('hello', false); signIn(); return; }
    if (arrival.error) { heldAsk(sessionStorage); notify({ title: 'Google sign-in did not finish' }); begin('hello', false); return; }
    if (arrival.share) notify({ title: refusal(arrival.share) });
    if (arrival.share && !m.person) { begin('hello', false); if (m.google || m.test) signIn(); else setCurtain('open'); return; }
    if (m.person) begin('home', false);
    if (arrival.ok && m.person) notify({ title: 'Signed in', line: m.person.email });
    if (arrival.chatgpt && m.person) notify(CHATGPT[arrival.chatgpt] ?? { title: 'ChatGPT did not connect' });
    if (stewardIn && STEWARD[stewardIn]) notify(STEWARD[stewardIn]!(ofIn!));
    if (arrival.google && m.person) notify(GOOGLE[arrival.google] ?? { title: 'Google did not connect' });
  };
  useEffect(() => { if (!mayBeFirst && sharedPage === null) lists.start(); void who.now(); const off = whenBack(who.back); return () => { off(); who.stop(); }; }, []);
  // No answer to who is here: the Lounge.
  useEffect(() => { if (asked && !me) settle.current(); }, [asked]);

  // The mark leaves once the strip or the first page is in, or 2.5 s after the shell is drawn (splash.ts, #487).
  const lift = useRef<ReturnType<typeof splash> | null>(null);
  // A link to a page came with that page's front where the mark is (src/page/share.ts): it holds until the page is in.
  const fronted = (): boolean => { const o = document.getElementById('opening'); return Boolean(o && getComputedStyle(o).display !== 'none' && document.documentElement.dataset.arrive === 'page'); };
  useEffect(() => {
    lift.current = splash(() => {
      const mark = document.getElementById('opening') as Opening | null;
      // What the app opens with goes by itself, over into the Lounge's first card where that is what stands there (opening/open.ts).
      if (mark?.land) { mark.land(document.querySelector<HTMLElement>('.strip .slot[data-lead]')); return; }
      mark?.classList.add('gone');
      // Gone from the page, not left over the top edge as an opaque full-screen box at opacity 0.
      window.setTimeout(() => mark?.remove(), mark?.classList.contains('lid') ? 700 : 560);
    }, fronted() ? FRONT_MS : SPLASH_MS);
    // A first look: the mark gives way to the sign-in once that is drawn, and after GREET_MS to whichever is there, the sign-in or the Lounge.
    if (mayBeFirst) {
      const known = new Promise<void>((r) => { settle.current = () => { r(); setUnknown(false); }; });
      lift.current.hold(known);
      window.setTimeout(() => settle.current(), GREET_MS);
    }
    // The kept Lounge is drawn already: nothing to wait for, but for its first picture where the app opens with something to look at meanwhile.
    if (lounge.length) { const p = document.documentElement.dataset.open === undefined ? null : featuredNow.current && lounge.find((x) => x.id === featuredNow.current); if (p) lift.current.after(pictured(p.cover && shotFor(p.cover))); else lift.current.now(); }
    return () => lift.current?.cancel();
  }, []);
  // A card whose picture is late has something stand in it until it comes.
  useEffect(() => lateIn(document.body), []);
  // A link's front stays until its work has drawn (below), not only loaded; any other mark goes on the first frame.
  const first = useCallback(() => { if (!fronted()) lift.current?.now(); }, []);
  // A new release while the app stood open (P2-24): coming back to it, it loads the new one, where nothing of theirs is open (release.ts).
  const opened = useRef<string | null>(null), calm = useRef(true);
  calm.current = quietFor({ focus: focus || reel !== null, curtain, profile: Boolean(profile), sheet: Boolean(more) || Boolean(said) || sheetOf || sharing !== null || signing !== null });
  useEffect(() => {
    const read = (): Promise<string | null> => fetch('/api/health', { cache: 'no-store' }).then((r) => r.json() as Promise<{ release?: string | null }>).then((b) => b.release ?? null, () => null);
    void read().then((r) => { opened.current = r; });
    const back = (): void => { if (document.visibilityState !== 'visible') return; void read().then((r) => { if (staleOf(opened.current, r) && calm.current && !drafting()) location.reload(); }); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);
  // The colour the next opening stands on: of the work it will open on, what was read since counted in (opened.ts).
  useEffect(() => { if (!lounge.length) return; const first = openOn(lounge.filter((p) => !further.current.some((x) => x.id === p.id)), sigs, read, Date.now()).first; for (const [k, v] of [[GROUND, groundOf(first)], [FRONT, first?.cover && shotFor(first.cover)]] as const) if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); }, [lounge, sigs, read]);
  // A shut stage has no page to wait for: the mark leaves as soon as it says why.
  useEffect(() => { if (closed) lift.current?.now(); }, [closed]);
  const open = curtain === 'open';
  useEffect(() => { if (open) localStorage.setItem(TALKED, '1'); }, [open]);
  // One column beside the stage: the agents' panel and the comments take turns in it.
  useEffect(() => { if (open) setColumn(false); }, [open]);
  // Turned on its side with the sheet up, a tablet has room beside the work: the sheet becomes the column.
  useEffect(() => { if (panel && said) { setSaid(false); setColumn('read'); } }, [panel]);
  /** The slash, and Escape, for the comments of the work on stage (set below, where that work is known). */
  const slash = useRef<() => boolean>(() => false), shut = useRef<() => boolean>(() => false), outOfReel = useRef<() => boolean>(() => false);
  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      // In Focus the keys are the page's: Escape only leads out of it (the focus listener below), and Ctrl or Cmd with ← → turns to the next work.
      // A plain ← → never turns, whoever holds the keys (owner 12-23): the page is given them (Pages.tsx giveKeys).
      if (focusNow.current) { if (e.key === '/' && mayTalkNow.current && !writing(e.target)) { e.preventDefault(); sayNow.current(); return; } if (across(e) && !writing(e.target)) { const s = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (s) { e.preventDefault(); turner.current?.key(s); } } return; }
      if (e.key === 'Escape' && (e.defaultPrevented || playerUp())) return;
      if (e.key === 'Escape' && curtain === 'closed' && (shut.current() || outOfReel.current())) return;
      // A shut stage goes where a tap on its ground goes.
      if (e.key === 'Escape' && curtain === 'closed' && closed && !profile) { toLounge(); return; }
      const did = keyDoes({ key: e.key, mod: e.ctrlKey || e.metaKey || e.altKey, editing: writing(e.target), talk: inTalk(e.target), line: false }, curtain, panel, matchMedia('(hover: hover) and (pointer: fine)').matches);
      if (did === 'fold') setCurtain('closed');
      else if (did === 'open' && slash.current()) e.preventDefault();
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [curtain, panel, closed, profile]);

  /** A tap on the curtain: an address to open, the test sign-in, or a step to go to. */
  const answer = (c: Choice | string): void => {
    if (typeof c === 'string') return;
    if (c.copy) { void navigator.clipboard?.writeText(c.copy).then(() => notify({ title: 'Copied' }), () => undefined); return; }
    if (c.href) { location.href = c.href; return; }
    if (c.go === 'test') { advance(c.label, 'test'); void api.testIn().then(async () => { await who.anew(); setTurns((t) => [...t.slice(0, -1), { step: 'born' }]); }); return; }
    if (c.go === 'home') { joined(); return; }
    if (c.go) advance(c.label, c.go);
    else setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, answer: c.label } : x)));
    if (c.fold) setCurtain('closed');
  };
  const back = (): void => {
    if (backOf(turns) === 'fold') { setCurtain('closed'); return; }
    setTurns((t) => t.slice(0, -1).map((x, i, a) => (i === a.length - 1 ? { step: x.step, ...(x.lines ? { lines: x.lines } : {}), ...(x.making ? { making: x.making } : {}) } : x)));
  };
  // Folding after the curtain's steps ended starts them over next time it opens; folding on the tone keeps the one that shows.
  useEffect(() => {
    const now = turns[turns.length - 1]?.step ?? '';
    if (curtain === 'closed' && (!steps[now] || steps[now]?.foldAfter || now === 'young' || now === 'tone')) setTurns((t) => startOver(t, { step: me?.person ? 'home' : 'hello' }));
  }, [curtain]);

  // The line Focus goes along, and the page on stage. A page gone from it (hidden, deleted) leads out of Focus.
  // One just made theirs has left the shelf the link gave it for theirs, and is on the stage all the while (nowTheirs).
  const bays = [...shelves, ...mineShelves], lineNow = focused ? (typeof focused.line === 'string' ? bays.find((b) => b.id === focused.line)?.pages ?? [] : focused.line) : [];
  const pages = focused && wanted.current === focused.id && !lineNow.some((p) => p.id === focused.id) ? bays.find((b) => b.pages.some((p) => p.id === focused.id))?.pages ?? lineNow : lineNow;
  const at = focused ? pages.findIndex((p) => p.id === focused.id) : -1;
  /** Focus's turn to the next or previous work, for its key and its buttons (the edge sweep's own turn, Pages.tsx). */
  const turner = useRef<Turner | null>(null);
  /** The page the rail, the menu and the marks act on: Focus's, or a card's whose menu is up. */
  const page = focused ? (at >= 0 ? pages[at] : undefined) : pick ? line.find((p) => p.id === pick.id) ?? row?.find((p) => p.id === pick.id) : undefined;
  useEffect(() => { if (focused && at < 0) setFocused(null); }, [focused, at]);
  const focusNow = useRef(false); focusNow.current = focus;
  // What was on stage this visit, and where each tiffin was left: Mine shows both the moment Focus closes, unasked.
  const [looked, setLooked] = useState<ReadonlySet<string>>(() => new Set());
  /** The chapters of the tiffins met while Focus is open, each asked for once. */
  const met = useRef(new Map<string, Promise<Sheet | null>>());
  const chaptersIn = (tr: string): Promise<Sheet | null> => { const m = met.current; if (!m.has(tr)) m.set(tr, chaptersOf(tr)); return m.get(tr)!; };
  useEffect(() => { if (!focus) met.current.clear(); }, [focus]);
  const [whole, setWhole] = useState<Sheet | null>(null);
  const many = page?.tr ? chapterCount(page.tr, covers, lounge) : 1;
  useEffect(() => {
    const id = (focused || row) && page?.id, tr = page?.tr; if (!id) return;
    setLooked((s) => (s.has(id) ? s : new Set(s).add(id)));
    if (!tr || !hasChapters(many)) return;
    let live = true;
    void chaptersIn(tr).then((s) => { if (!s) return; if (live) { setWhole(s); setFocused((f) => f && alongTiffin<PageInfo, Focused>(f, s.chapters)); } setLeft((l) => new Map(l).set(tr, { chapters: s.chapters, id })); });
    return () => { live = false; };
  // A link's work is on stage before the covers that say its tiffin has more.
  }, [focused !== null || row !== null, page?.id, hasChapters(many)]);
  // In Focus the page has the screen alone (owner 12-21), with a faint ✕ and ⋯ at its foot. Called, by a short tap on it or a press of
  // the ⋯, it stands back whole and what is the app's stands around it, on none of it (setback.ts, owner 12-26), until a press on the work
  // or Escape gives it the screen again. As it opens, or goes on to another tiffin, what it is is told over its foot, where nothing of its
  // own is, for 3 s. Not to whoever a link brought (owner 12-24): their first screen is the work alone.
  const [around, setAround] = useState<'told' | 'called' | null>(null);
  /** The page in Focus that has drawn (Pages.tsx), and whether this is still the first look of someone a link brought. */
  const [up, setUp] = useState<string | null>(null), came = useRef(sharedPage !== null);
  playsNow.current = up !== null;
  /** The pages that no longer stand as they opened (Pages.tsx `onMoved`): a point on one is no longer where it was. */
  const [moved, setMoved] = useState<ReadonlySet<string>>(new Set());
  /** The page in Focus that says its own name. */
  const [selfNamed, setSelfNamed] = useState<string | null>(null);
  /** The work that leaves the foot of the screen free: over any other, a game too, the line waits behind the ⋯, which tells that there is something. */
  const [roomy, setRoomy] = useState<string | null>(null);
  /** The pages that say they are games: the app's marks are away while one is in the hands (owner 12-23). */
  const [games, setGames] = useState<ReadonlySet<string>>(new Set());
  /** The work in Focus is a game: it says so, or its category does. The app's marks keep off its controls (Pages.tsx clearFoot), and are away while it is in the hands. */
  const game = Boolean(focus && page && !closed && (games.has(page.id) || page.feat?.cat === 'games'));
  /** It is in the person's hands: a finger or a key is down, or was HANDS_OFF ago (for a visitor, guest.ts DOOR). Nothing of the app's shows then, or takes a press. */
  const [hands, setHands] = useState(false), lifted = useRef(0);
  const inHand = (on: boolean): void => { clearTimeout(lifted.current); setHands(true); fingerOn(on); if (!on) lifted.current = window.setTimeout(() => setHands(false), visitor.may ? DOOR.rest : HANDS_OFF); };
  useEffect(() => () => { clearTimeout(lifted.current); setHands(false); fingerOn(false); }, [focus, page?.id]);
  useEffect(() => { setAround((a) => (focus && a === 'called' ? 'called' : focus && !came.current && !(reel !== null && matchMedia('(max-width: 599px)').matches) ? 'told' : null)); return () => { if (focus) came.current = false; }; }, [focus]);
  // Turned on from the work the link brought, the marks come as for anyone.
  useEffect(() => { if (focus && page && page.id !== sharedPage) came.current = false; }, [page?.id]);
  /** Looking at the work their link named, until they leave it (one-agent.ts). */
  const [guest, setGuest] = useState(sharedPage !== null), lookedAt = useRef(false);
  useEffect(() => { if (focus && page?.id === sharedPage) lookedAt.current = true; else if (focus ? page : lookedAt.current) setGuest(false); }, [focus, page?.id]);
  // Gone on to another tiffin, its name is told; a work called back stays so, and so does the next one turned to.
  useEffect(() => { if (focus && !came.current && !(reel !== null && matchMedia('(max-width: 599px)').matches)) setAround((a) => a ?? 'told'); }, [page?.tr]);
  // The link's front is the lid of its box: it lifts off once the work under it has drawn (index.html #opening.lid).
  useEffect(() => { if (up === null || up !== sharedPage || !fronted()) return; document.getElementById('opening')?.classList.add('lid'); lift.current?.now(); }, [up]);
  useEffect(() => {
    if (around !== 'told' || more || said || sheetOf) return;
    // Counted from when the page is there to be seen: while it loads, what it is stands with its cover.
    let t = window.setTimeout(function gone() {
      // Not from under the mouse on its way to it.
      if (matchMedia('(hover: hover)').matches && document.querySelector('.place:hover')) { t = window.setTimeout(gone, 500); return; }
      setAround((a) => (a === 'told' ? null : a));
    }, up !== page?.id ? CHROME_WAIT : CHROME_FOR);
    return () => clearTimeout(t);
  }, [around, more, said, sheetOf, page?.id, up]);
  // Someone new, signed out, is told once what tiffin is, in its own words, while the first work
  // is on its way: what time there is to read it in is the wait's. It goes by itself or with the first touch, and a tap on it opens where their agents connect.
  // Not over a work a link brought (owner 12-24), nor over a project's or a maker's page: that screen is theirs.
  const greets = Boolean(me && !me.person) && !closed && curtain === 'closed' && !profile && !unknown && !signing && sharedPage === null && maker === null;
  useEffect(() => {
    if (!greets || localStorage.getItem(GREETED)) return;
    const t = window.setTimeout(() => { localStorage.setItem(GREETED, '1'); notify({ mark: true, passing: true, title: 'Hello people.', line: 'Upload your things to share with the others via MCP.', ms: 5000, onTap: () => { setOver(false); setCurtain('open'); } }); }, GREET_AFTER); return () => clearTimeout(t);
  }, [greets]);
  // While a link's work is still on its way, the tab says what the server wrote of it (src/page/share.ts).
  useEffect(() => { if (closed || !wanted.current) document.title = titleOf(focus && !closed ? page?.title : null); }, [focus, closed, page?.title]);
  /** What a work says of itself, where the list it was opened from (a maker's page, a tiffin's chapters) does not carry it. */
  const toldOf = (p: PageInfo): PageInfo => { const q = p.subtitle && p.maker ? undefined : lounge.find((x) => x.id === p.id) ?? mine.find((x) => x.id === p.id); return q ? { ...p, subtitle: p.subtitle ?? q.subtitle, maker: p.maker ?? q.maker } : p; };
  /** Which shelf the page on stage stands on: Save is the Lounge's, Send to the Lounge and Hide are Mine's. */
  const on: Shelf | null = page ? (page.id.startsWith('pg_') && ownsTiffin(page.tr, covers) ? 'mine' : shelfOf(mine, page.id)) : null;
  // The address says which page is in Focus (/?p=…), or which work the Lounge stands on (/?at=…), so a reload opens it again.
  useEffect(() => {
    if (!loaded || closed) return;
    const placed = (id: string | null): boolean => { const own = mine.find((x) => x.id === id && !x.kept); return own ? sent[own.id] ?? own.lounge === true : lounge.some((x) => x.id === id && (x.lounge === true || x !== named.current?.page)); };
    // The key it came with, or the one of a link of theirs that is open: a draft, and a work whose link is closed, open for them alone.
    const keyIn = (id: string | null): string | null => { if (id === sharedPage && sharedKey) return sharedKey; const its = mine.find((x) => x.id === id); return !its || its.draft || placed(id) ? null : its.key ?? null; };
    // One of theirs is on screen in a reel alone: in the lists it was opened from, and in the Lounge after it, it is not.
    const at = reel !== null || placed(stand) || (tab === 'lounge' && lounge.some((x) => x.id === stand)) ? stand : null;
    const want = focused && page ? addressOf(page.id, 'page', keyIn(page.id)) : standAddress(at, turned.current, placed(at), keyIn(at));
    // Said again once Focus has given back its history entry (opener.ts backCloses), which lands on the entry before it.
    const put = (): void => { if (location.pathname + location.search !== want) history.replaceState(history.state, '', want); };
    put(); addEventListener('popstate', put);
    return () => removeEventListener('popstate', put);
  }, [page?.id, focused !== null, loaded, closed, stand, mine, lounge, tab, reel]);
  // A page on stage two seconds is one view (src/page/views.ts, D6); the server counts it once a person a day, never its owner's.
  useEffect(() => {
    if (!page?.id.startsWith('pg_')) return;
    const id = page.id, key = page.key ?? (id === sharedPage ? sharedKey : null);
    const t = setTimeout(() => { if (!document.hidden) void api.view(id, key); }, VIEWED_AFTER);
    return () => clearTimeout(t);
  }, [page?.id]);
  // Opened to be put on the Home Screen: the rest is the browser's own menu, which no page may open.
  const [pinning, setPinning] = useState<{ id: string; from: DOMRect | null } | null>(null);
  const toHome = (p: PageInfo, from: DOMRect | null = null): void => { setMore(false); setFocused((f) => (f?.view === 'seat' ? { ...f, view: 'full' } : f)); setPinning({ id: p.id, from }); };
  useEffect(() => { if (focused && page && pinAsked(page.id)) toHome(page); }, [focused !== null, page?.id]);
  // Their own page in full as long is an opening of theirs, which is no view (src/page/views.ts opened).
  const ownOn = focused && !closed && page && mine.some((p) => p.id === page.id && !p.kept) ? page.id : null;
  useEffect(() => {
    if (!ownOn) return;
    let t = 0;
    const seen = (): void => { clearTimeout(t); if (!document.hidden) t = window.setTimeout(() => void api.opened(ownOn, standalone()), VIEWED_AFTER); };
    // An app on a Home Screen stands for days: brought back is opened again.
    seen(); document.addEventListener('visibilitychange', seen);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', seen); };
  }, [ownOn]);
  // A page in Focus as long as a view is read (read.ts): it goes to the Profile's archive, and the Lounge features another next time.
  const shown = !closed && (focused || row) ? page : undefined;
  useEffect(() => {
    if (!shown) return;
    const id = shown.id;
    const t = setTimeout(() => { if (!document.hidden) setRead((r) => (r[id] ? r : { ...r, [id]: Date.now() })); }, VIEWED_AFTER);
    return () => clearTimeout(t);
  }, [shown?.id]);
  /** What was played and read is the person's: it does not stay on a device they left. Theirs is on the server, and back as they are. */
  const forgetPlayed = (): void => { setPlays({}); setRead({}); setSigs({}); };
  // A page of Living on stage stands out no more, and once it has stayed as long as a view the server knows it was seen: a
  // page asks for its data as it comes on, so telling it sooner would take away the marks of what is new in it (fresh.ts).
  useEffect(() => {
    if (!shown) return;
    const id = shown.id;
    living.look(id);
    const t = setTimeout(() => { if (!document.hidden) living.tell(id); }, VIEWED_AFTER);
    return () => clearTimeout(t);
  }, [shown?.id]);
  // A stay in Focus is a signal (rank.ts): how long it lasted, the hour, and where the person left off.
  useEffect(() => {
    if (!shown) return;
    const id = shown.id, t0 = Date.now();
    return () => {
      const now = Date.now(), ms = now - t0;
      setSigs((g) => ({ ...g, [id]: signalAfter(g[id], id, stayOf(ms), now, new Date(now).getHours(), { done: ms >= FINISH || ms < QUICK }) }));
    };
  }, [shown?.id]);
  /** A like or a save adds to the page's signal. */
  const signal = (id: string, add: number): void => { const now = Date.now(); setSigs((g) => ({ ...g, [id]: signalAfter(g[id], id, add, now, new Date(now).getHours()) })); };
  // Opened, the person's page has its plays seen: its card is no longer lit.
  useEffect(() => { if (page?.used) setSeen((s) => sawUsed(s, page)); }, [page?.id]);
  /** The person's own page in Focus, where the place has agents: Hermes can be asked to change it. */
  const ofMine = Boolean(agents && focus && page?.id.startsWith('pg_') && !page.journal && mine.some((p) => p.id === page.id && !p.kept));
  /** Someone else's work there, open to spin-offs: the first words over it make the person's own (StageTalk.tsx), and the talk is about that. */
  const [opens, setOpens] = useState<string | null>(null), [spinOff, setSpinOff] = useState<{ from: string; page: PageInfo } | null>(null);
  const seated = Boolean(hermes?.seats.length), others = Boolean(agents && seated && focus && page?.id.startsWith('pg_') && !page.journal && !ofMine);
  useEffect(() => {
    if (!others || !page) return;
    let on = true; const id = page.id;
    void api.details(id, page.key ?? (id === sharedPage ? sharedKey : null)).then((d) => { if (on && d?.remix) setOpens(id); });
    return () => { on = false; };
  }, [others, page?.id]);
  const copy = page && spinOff?.from === page.id ? spinOff.page : null, /** Theirs to be spoken to, or not yet known to be. */ withHermes = Boolean(agents && me?.person && (seated || !hermes));
  /** One ask, one page: words said again while it is being made wait for the same one. */
  const spinning = useRef<Promise<string | null> | null>(null);
  const spin = (p: PageInfo): Promise<string | null> => (spinning.current ??= api.remix(p.id, p.key ?? (p.id === sharedPage ? sharedKey : null)).then((r) => {
    if (!r.id) return null;
    const { id, title, subtitle, tiffin, color, cover, feat } = { ...p, ...r };
    setSpinOff({ from: p.id, page: { id, title, tiffin, color, likes: 0, ...(subtitle ? { subtitle } : {}), ...(cover ? { cover } : {}), ...(feat ? { feat } : {}) } }); setFresh((f) => f + 1);
    return id;
  }, () => null).finally(() => { spinning.current = null; }));
  /** Whether the place can hear, asked once where someone can be spoken to. */
  const [hears, setHears] = useState(false), hear = useRef(false);
  const talking = over && curtain === 'open', talkNow = useRef(false); talkNow.current = talking;
  const talkOver = (speak = false): void => { hear.current = speak; setOver(true); setCurtain('open'); };
  /** The talk over the work on stage (Talk.tsx), and the AI they chose for it: it takes the keys at once (iOS gives them to the press itself). `words`: said before, to be said again. */
  const sayingNow = useRef(false);
  const [saying, setSaying] = useState<{ /** When it was opened. */ at: number; to: string | null; /** Opened on what was said. */ room?: boolean; words?: string; /** Opened to speak. */ speak?: boolean; /** By a finger still down, from this height. */ held?: number | undefined; /** Opened to put another work with it. */ bring?: boolean; /** Come to by Back from a work a link brought (Talk.tsx). */ card?: boolean } | null>(null);
  /** A page's tiffin.ask() (PageAsk.tsx): the exact words it asks the person to send, and where its answer goes. One at a time. */
  const [pageAsk, setPageAsk] = useState<(PageAskRequest & { words: string; label?: string | undefined; at: number; /** The AI it showed first, or the person chose. */ to_ai?: string; /** That one, as tiffin refused it. */ refused?: string | undefined; sending?: boolean; error?: string | null }) | null>(null), pageAskRef = useRef(pageAsk); pageAskRef.current = pageAsk;
  const gates = useRef(new Map<string, Gate>());
  /** What was on the stage, the last first: what one thinks of is most often among them. */
  const seenLast = useRef<string[]>((localStorage.getItem(SEEN_LAST) ?? '').split(',').filter(Boolean));
  const askOver = (to: string | null = null, words?: string, speak = false, bring = false, held?: number): void => { const room = !words && !speak && !bring && !to && goesOn; flushSync(() => { setNotes([]); setOver(false); setCurtain('closed'); setAround(null); setSaying({ at: Date.now(), to, speak, bring, held, room, ...(words ? { words } : {}) }); }); };
  const unsay = useCallback(() => setSaying(null), []), leaveCard = useCallback(() => { setSaying(null); outOfFocus(); }, []);
  useEffect(() => { if (focus && page?.id.startsWith('pg_') && !page.journal) localStorage.setItem(SEEN_LAST, (seenLast.current = [page.id, ...seenLast.current.filter((x) => x !== page.id)].slice(0, 9)).join()); }, [focus && page?.id]);
  /*
   * What is said to the page on stage (CONTEXT.md Ask), wherever Hermes is not at hand to be spoken to itself: kept by tiffin, taken by
   * an AI of theirs, and what comes of it comes in here. Their own page changes in place. Of someone else's work it is a page of their
   * own, which stands after that work and is turned to once it has drawn, so what was and what came are one press apart.
   * Where Hermes is at hand, what is read here of their own page is the change of it that waits for their word (CONTEXT.md Keep).
   */
  const viewingWork = Boolean(reel !== null && (row || tab === 'lounge') && !focused);
  const askKey = page ? page.key ?? (page.id === sharedPage ? sharedKey : null) : null, askPage = (focus || framedFocus || viewingWork) && !closed && (!withHermes || ofMine) && page?.id.startsWith('pg_') && !page.journal ? page : null;
  const mayHear = Boolean(agents ? seated : me?.person && askPage); useEffect(() => { if (mayHear) void hearingHere().then(setHears); }, [mayHear]);
  /** The ask whose end is news here, until they go on to another work. */
  const [news, setNews] = useState<Ask | null>(null);
  /** What happened last in front of them on this work: the ask they said, or the change of their page that came in. And what the line has told them (over.ts). */
  const [here, setHere] = useState<string | null>(null), [sawThing, setSawThing] = useState<string | null>(null);
  useEffect(() => setHere(null), [page?.id]);
  /** The change of their page that they were last shown here, which waits for their word: another one comes in over what plays. */
  const heldAt = useRef<{ page: string; change: string | null } | null>(null);
  const { on: asks, of: asksOf, again: asksAgain, add: asksAdd } = useAsks(askPage, askKey, Boolean(me?.person), (a) => {
    setNews(a);
    if (a.state !== 'done' || !a.made || !page) return;
    if (a.made.change) return;
    if (a.made.page === page.id) freshOn(page.id, a.ended ?? Date.now()); else turnTo(a.made.page, 1);
  });
  /** Something they said over it is open, or the last of it came to nothing: the talk is opened on that. */
  /** Somebody with no account: what they would change goes by a line to an AI of theirs, and what it makes plays here (Guest.tsx). */
  const visitor = useGuest({ on: Boolean(me && !me.person && me.visits), page: askPage, pageKey: askKey, mayAsk: Boolean(asks?.may && asksOf === askPage?.id),
    onMiss: (why) => notify({ title: why === 'SHUT' ? 'Its maker closed it to new versions' : why === 'RATE_LIMITED' ? 'Try again in a minute' : askMiss(why, null) }), onBack: (why) => notify({ title: 'It came back', line: 'Copy why', ms: 10_000, onTap: () => void copySoon(Promise.resolve(why)) }),
    onMade: (id, v) => { setSaying(null); if (askPage?.id !== id) turnTo(id, 1); else if (v > 1) freshOn(id, Date.now()); } });
  // Signed in at this browser, what it made before is theirs.
  useEffect(() => { if (!me?.person || !lineKept(localStorage)) return; keepLine(localStorage, null); if (!broughtIn) void api.keepAll().then((l) => { if (l.length) setFresh((f) => f + 1); }); }, [me?.person?.email]);
  const goesOn = Boolean(asks && (asks.mine.some((a) => isOpen(a) || (a.state === 'failed' && !a.seen)) || lastOf(asks.mine)?.state === 'failed'));
  sayingNow.current = Boolean(saying);
  const newsOf = useMemo(() => new Set(news ? [news.id] : []), [news]);
  useEffect(() => { if (news && page && ![news.as, news.page, news.made?.page].includes(page.id)) setNews(null); }, [page?.id]);
  // What came is seen once it is on the stage; what did not, once it is said there. What is spoken of already stays: turning back and forth is of that.
  useEffect(() => { for (const a of asks ? allOf(asks) : []) if (!a.seen && (a.state === 'failed' || (a.state === 'done' && a.made?.page === askPage?.id))) { setNews((n) => (n && [n.as, n.made?.page].includes(askPage?.id) ? n : a)); void api.seenAsk(a.id); } }, [asks, askPage?.id]);
  /** What came last of what they said, against what was. */
  const [prior, setPrior] = useState<{ of: string; page: PageInfo | null } | null>(null), [earlier, setEarlier] = useState<string | null>(null);
  const cameLast = asks ? [nowOf(allOf(asks), newsOf), ...allOf(asks).filter((a) => a.made?.page === askPage?.id), ...asks.mine].find((a) => a?.state === 'done' && a.made) ?? null : null;
  useEffect(() => setEarlier(null), [askPage?.id]);
  useEffect(() => {
    if (!cameLast || cameLast.made!.page !== askPage?.id || cameLast.as === askPage.id || prior?.of === cameLast.id) return;
    const known = pages.find((p) => p.id === cameLast.as);
    if (known) setPrior({ of: cameLast.id, page: known }); else void api.lone(cameLast.as).then((r) => setPrior({ of: cameLast.id, page: r?.page ?? null }));
  }, [cameLast?.id, askPage?.id]);
  const unkept = asksOf === askPage?.id ? asks?.held ?? null : null, [undone, setUndone] = useState<{ page: string; change: Kept } | null>(null);
  useEffect(() => {
    if (!asks || !askPage || asksOf !== askPage.id) return;
    const was = heldAt.current, now = unkept?.change ?? null;
    heldAt.current = { page: askPage.id, change: now };
    if (was?.page !== askPage.id || !now || now === was.change) return;
    setHere(now); setEarlier(null); setUndone((u) => (u?.change.change === now ? null : u)); freshOn(askPage.id, Date.now());
  }, [asks, askPage?.id]);
  /** Nothing of it waits for them any more: Mine says so, and what plays plays on (its lists asked for again would load it anew). */
  const settled = (id: string): void => { setMine((a) => a.map((p) => (p.id === id && p.yours ? { ...p, yours: undefined } : p))); void mineTiffins().then(setCovers); };
  /** Their yes: it takes the page's place for everyone, now or once its look is in. Whether that is now; null where it did not go through. */
  const yes = async (k: Kept): Promise<boolean | null> => {
    if (!askPage) return null;
    const id = askPage.id, r = await api.change(id, k.change, 'keep');
    await asksAgain();
    if (!r) { notify({ title: 'That did not go through' }); return null; }
    setUndone(null); settled(id);
    return Boolean(r.kept);
  };
  const keep = async (k: Kept): Promise<boolean> => {
    const now = await yes(k);
    if (now === false) notify({ title: 'Kept', line: 'It goes up once its check passes' });
    return now === true;
  };
  /** The page as it was before a change that waits for their word, for them too; or that change again. */
  const undo = async (k: Kept, again: boolean): Promise<void> => {
    if (!askPage) return;
    const id = askPage.id, r = await api.change(id, k.change, again ? 'back' : 'undo'), on = await asksAgain();
    if (!r) { notify({ title: 'That did not go through' }); return; }
    setUndone(again ? null : { page: id, change: k }); setEarlier(null);
    if (!on?.held) { settled(id); freshOn(id, Date.now()); }
  };
  /** What they have just let everyone have, and the version it is: the same switch takes it back while they stay. */
  const [upped, setUpped] = useState<{ page: string; came: Came; at: { version: number; before: number } | { change: string } } | null>(null), [wasOn, setWasOn] = useState(false);
  const askFlip = ((): Flip | null => {
    const a = cameLast, id = askPage?.id; if (!id) return null;
    /** The page as it was at a version, by its picture, and whose it was. */
    const at = (v: number | string | undefined): Pick<Flip, 'picture' | 'hand'> => (typeof v === 'number' ? { picture: `/api/pages/${id}/versions/${v}/picture`, hand: handAt(asks, v) } : {});
    if (unkept) { const was = earlier === unkept.change; return { of: unkept.change, was, ...at(unkept.before), go: () => { setEarlier(was ? null : unkept.change); turner.current?.fresh(id, Date.now(), undefined, was ? undefined : unkept.before); } }; }
    if (!a) return null;
    if (a.made!.page !== id) return { of: a.id, was: true, ...(askPage.cover ? { picture: askPage.cover } : {}), go: () => turnTo(a.made!.page, 1) };
    if (a.page !== id) return prior?.of === a.id && prior.page ? { of: a.id, was: false, ...(prior.page.cover ? { picture: prior.page.cover } : {}), go: () => turnTo(a.as, -1, prior.page) } : null;
    const was = earlier === a.id, before = a.made!.before;
    return !before ? null : { of: a.id, was, ...at(before), go: () => { setEarlier(was ? null : a.id); turner.current?.fresh(id, Date.now(), undefined, was ? undefined : before); } };
  })();
  /** Something was said with no AI of theirs left to hear it: the way to connect one stands over the work until one is in, or they go back. */
  const [bringing, setBringing] = useState(false);
  const told = useTold(Boolean(me?.person), (a) => [askPage?.id, sharedPage].some((id) => id && [a.as, a.page, a.made?.page].includes(id)), (a) => {
    if (sayingNow.current && [a.as, a.page].includes(askPage?.id ?? '')) return;
    const is = cameBack(a), of = { title: a.title, color: a.color, ...(a.cover ? { cover: a.cover } : {}) }, work = a.made?.page ?? a.as;
    if (!is) { notify({ ...of, title: askLine(a), line: a.title, ms: 10_000, onTap: () => void openAsk(a) }); return; }
    setBacks((l) => inFront(l, { ...is, ...of, work, on: [work, a.as], ...(a.by ? { who: a.by } : {}), ...(a.app ? { app: a.app } : {}), seen: () => { if (!isOpen(a)) void api.seenAsk(a.id).then(() => told.again()); }, go: (change) => void openAsk(a).then(() => { if (change) setTimeout(() => sayNext.current(work), 360); }) }));
  });
  /** Good news, asked for once as the app opens (GoodNews.tsx). It waits in the drawer with what came back, and its cloth comes down only when it is asked for there. */
  const [good, setGood] = useState<GoodNewsSaid | null>(null), askedGood = useRef(false);
  useEffect(() => {
    if (!me?.person || askedGood.current) return;
    askedGood.current = true;
    if (location.search || location.pathname !== '/') return;
    void api.news().then((n) => { if (n) setGood(n); });
  }, [me?.person]);
  const [goodUp, setGoodUp] = useState(false);
  /** What came back and has not been looked at (News.tsx), the last first: opened there, or its work on stage, it is no news any more. */
  const [backs, setBacks] = useState<NewsItem[]>([]), [calls, setCalls] = useState(0), sayNext = useRef((_: string): void => {}); sayNext.current = (id) => { if (askPage?.id === id) askOver(); };
  useEffect(() => { if (focus && page) setBacks((l) => (l.some((x) => x.on.includes(page.id)) ? l.filter((x) => !x.on.includes(page.id)) : l)); }, [focus && page?.id, backs]);
  useEffect(() => { if (!me?.person) setBacks([]); }, [me?.person]);
  const pending = [...told.list, ...(asks?.mine ?? [])].some((a) => a.state === 'waiting'), apps = useApps(!me?.person ? '' : bringing ? 'comes' : talking ? 'said' : pending ? 'waits' : (askPage && !withHermes) || pageAsk ? 'stage' : ''), theirs = useMemo(() => (apps ? handsOf(apps) : null), [apps]);
  /** Their AIs at the foot of the work, once read, and whom the next words go to. */
  const ais = !me?.person ? [] : apps && aisOf(apps, asks), aiNow = saying?.to && ais?.some((x) => x.name === saying.to) ? saying.to : ais && apps ? aiFor(ais, apps, asks) : null;
  /** Whom a page's proposed words go to: the AI its sheet showed first stays the one. */
  const pageAskTo = whoHears(pageAsk?.to_ai, aiNow, ais ?? [], pageAsk?.refused);
  useEffect(() => { if (pageAsk && !pageAsk.to_ai && pageAskTo.to) setPageAsk({ ...pageAsk, to_ai: pageAskTo.to }); }, [pageAsk, pageAskTo.to]);
  const noneIn = noneLeft({ bringing, person: Boolean(me?.person), ais, withHermes }), wasOut = useRef(false);
  useEffect(() => { if (noneIn) wasOut.current = true; else if (bringing && ais?.length) {
    setBringing(false); if (wasOut.current) notify({ title: 'Connected' }); wasOut.current = false;
    // What they were writing as they went to connect is in the line again, to be sent.
    if (askPage && draftOf(askPage.id)) window.setTimeout(() => askOver(), 0);
  } }, [noneIn, bringing, ais?.length]);
  /** What someone made from a work of theirs and showed them, while it is on the stage: not theirs to share, and seen by being there. */
  const lent = focus && !closed ? told.shown.find((a) => a.made?.page === page?.id) : undefined;
  useEffect(() => { if (lent && !lent.seen) { setNews(lent); void api.seenAsk(lent.id).then(() => told.again()); } }, [lent?.id]);
  /** What others made from theirs (src/page/made-from.ts), and what of others they liked or saved: asked as Mine is shown, and again as what they marked changes. */
  const [made, setMade] = useState<MadeFrom[]>([]), [marked, setMarked] = useState<{ favorite: PageInfo[]; like: PageInfo[] }>({ favorite: [], like: [] });
  useEffect(() => { if (!me?.person) { setMade([]); return; } if (tab !== 'mine') return; let on = true; void api.madeFrom().then((l) => { if (on) setMade(l); }); return () => { on = false; }; }, [me?.person?.email, tab, told.list.length]);
  useEffect(() => {
    if (!me?.person) { setMarked({ favorite: [], like: [] }); return; }
    if (tab !== 'mine' || !marksIn) return;
    let on = true;
    for (const k of ['favorite', 'like'] as const) void (marks[k].length ? feed(k) : Promise.resolve([])).then((ps) => { if (on) setMarked((was) => ({ ...was, [k]: ps })); }, () => undefined);
    return () => { on = false; };
  }, [me?.person?.email, tab, marksIn, marks.favorite.length, marks.like.length]);
  /** What came of theirs: what was shown to them first, then the rest, the latest first. */
  const yoursAll = useMemo(() => {
    const one = new Map<string, PageInfo>();
    for (const a of told.shown) if (a.made && !one.has(a.made.page)) one.set(a.made.page, { id: a.made.page, title: a.title, tiffin: '', color: a.color, likes: 0, kept: true, ...(a.cover ? { cover: a.cover } : {}), sent: { name: a.by?.name ?? '', said: cameOf(a), fresh: !a.seen } });
    for (const m of made) if (!one.has(m.id)) one.set(m.id, lounge.find((p) => p.id === m.id) ?? { id: m.id, title: m.title, tiffin: '', color: m.color, likes: 0, ...(m.cover ? { cover: m.cover } : {}), maker: { name: m.maker, picture: m.face ?? '' } });
    return [...one.values()];
  }, [told.shown, made, lounge]);
  /** What of others they keep: saved, then liked. What is their own, or came of theirs, stands there already. */
  const othersAll = useMemo(() => {
    const not = new Set([...mine.filter((p) => !p.kept).map((p) => p.id), ...yoursAll.map((p) => p.id)]);
    return [...new Map([...mine.filter((p) => p.kept), ...marked.favorite.filter((p) => marks.favorite.includes(p.id)), ...marked.like.filter((p) => marks.like.includes(p.id))].map((p) => [p.id, p])).values()].filter((p) => !not.has(p.id));
  }, [mine, marked, marks, yoursAll]);
  /** To the maker of the work it was made from, and what went said once; or taken back. */
  const showTo = async (a: Ask, on: boolean): Promise<void> => {
    const r = await api.showAsk(a.id, on);
    if (!r.ask) { notify({ title: r.error === 'SHOW_LIMIT' ? 'Enough shown for today' : 'That did not go through' }); return; }
    if (on && a.to) notify({ title: `Shown to ${a.to.name}`, line: short(a.words) });
    await asksAgain();
  };
  /** The work an ask is about, or what came of it beside what was, with what was said over it where it is not over yet. */
  const openAsk = async (a: Told, key: string | null = null): Promise<void> => {
    const [was, came] = await Promise.all([api.lone(a.as, key), a.made && a.made.page !== a.as ? api.lone(a.made.page) : null]);
    const line = [was?.page, came?.page].filter((p) => p !== undefined), on = came?.page ?? was?.page;
    if (!on) { notify({ title: 'That page is not there now' }); return; }
    setProfile(false); setFocused({ line, id: on.id, mine: true }); setOver(true); setCurtain('closed');
  };
  // The work on stage, where it is all its tiffin holds.
  const lined = page && covers.find((c) => c.tr === page.tr && c.lined);
  /** What they stand on of the work on stage, and the line under it: asked for where there may be one, and again as something comes of what was said. */
  const standing = stood && stood.page === page?.id ? stood.version : null, [lineNews, setLineNews] = useState(0);
  const framedNow = framedFocus || (side && viewing && reel !== null && !focused);
  const theLine = useLine((focus || framedNow) && page && !closed && page.id.startsWith('pg_') && !page.journal && (framedNow || page.pile || mine.some((p) => p.id === page.id && !p.kept)) ? page.id : null, askKey, `${asksOf === page?.id ? `${asks?.mine.filter((a) => a.state === 'done').map((a) => `${a.id}${a.made?.version ?? ''}`).join() ?? ''} ${unkept?.change ?? ''}` : ''} ${lineNews}`);
  /** Its versions and family over the whole screen, from wherever its pile, its name or its Details was pressed. */
  const lineUnder = (p: PageInfo): void => {
    const was = { focused, stood, goneBy: goneBy.current, about: aboutIt ? { pick } : null };
    setMore(false); setPick(null); setRailUp(false); setTrees((t) => [...t, { n: (t.at(-1)?.n ?? 0) + 1, page: p, was }]); setTreeUnder(false);
  };
  const leaveTree = (): void => { const t = trees.at(-1); setTrees(trees.slice(0, -1)); if (!t) return; goneBy.current = t.was.goneBy; setFocused(t.was.focused); setStood(t.was.stood); if (t.was.about) { setPick(t.was.about.pick); setMore(true); } if (trees.length > 1 && t.was.focused) setTreeUnder(true); };
  /** A work or a version pressed there: it stands over them, whole at once where Play was pressed. */
  const fromTree = async (id: string, version: number | null, whole = false): Promise<void> => {
    const known = lounge.find((p) => p.id === id) ?? mine.find((p) => p.id === id) ?? (tree?.page.id === id ? tree.page : undefined), r = known ? { page: known, own: mine.some((p) => p.id === id && !p.kept) } : await api.lone(id);
    if (!r) { notify({ title: 'That page is not there now' }); return; }
    setTreeUnder(true); goneBy.current = []; setStood(version === null ? null : { page: id, version }); setFocused({ line: [r.page], id, mine: r.own || undefined, ...(whole ? { direct: true as const } : { view: 'seat' as const }) });
  };
  useEffect(() => { if (treeUnder && !focused) setTreeUnder(false); }, [treeUnder, focused]);
  /** The version on stage as it was asked for: a work gone to along the line is brought to it once it is up. */
  const laid = useRef('');
  /** The line is put away, and the work is as it is. */
  // The project somebody's page was gone to from is kept for as long as that page is up.
  useEffect(() => { if (!maker || isSource(maker)) setLibStood(null); }, [maker]);
  useEffect(() => { if (makerUnder && reel === null && !focused && !trees.length) setMakerUnder(false); }, [makerUnder, reel, focused, trees.length]);
  useEffect(() => { if (!maker) setMakerUnder(false); }, [maker]);
  const lineStep = (n: LineNode): void => {
    // Their own page as everyone has it is an earlier one to them, while a change of it waits for their word.
    const was = n.version === null || (n.current && !(unkept && n.page_id === page?.id)) ? null : n.version;
    setEarlier(null); setStood(was === null ? null : { page: n.page_id, version: was });
    laid.current = was === null ? '' : `${n.page_id}@${was}`; turner.current?.fresh(n.page_id, Date.now(), undefined, was ?? undefined);
  };
  useEffect(() => { setStood((s) => (s && s.page !== page?.id ? null : s)); }, [page?.id]);
  useEffect(() => {
    if (!page || standing === null || up !== page.id || laid.current === `${page.id}@${standing}`) return;
    laid.current = `${page.id}@${standing}`; turner.current?.fresh(page.id, Date.now(), undefined, standing);
  }, [standing, up, page?.id]);
  // Nor is what was up there now: the next one asked for waits for its own frame.
  useEffect(() => { if (!focused) { setStood(null); setUp(null); laid.current = ''; } }, [focus, !focused]);
  /** An earlier version is the page again, as a version of its own: what it takes over from stays in the line. */
  const bringVersion = (n: LineNode): void => { void api.restore(n.page_id, n.version!).then((r) => {
    if (!r) { notify({ title: 'That did not go through' }); return; }
    freshOn(n.page_id, Date.now()); setLineNews((x) => x + 1); settled(n.page_id); void asksAgain();
  }); };
  /** It went: what becomes of it stands where it was said (Talk.tsx). */
  const went = async (r: { ask?: Ask; error?: string }, to: string | null): Promise<boolean> => {
    if (!r.ask) { notify({ title: askMiss(r.error, to) }); return false; }
    asksAdd(r.ask); setHere(r.ask.id); setNews(null); told.again();
    await asksAgain(); return true;
  };
  const sayTo = async (words: string, to: string | null, second: Second | null = null, files: readonly File[] = []): Promise<Went> => {
    if (!askPage) return false;
    if (visitor.may) return visitor.say(words);
    if (!me?.person) { holdAsk(sessionStorage, { page: askPage.id, key: askKey, words, ...(files.length ? { files: files.length } : {}), at: Date.now() }); keepDraft(askPage.id, words); setSaying(null); if (!reach('ask', askPage)) begin('hello'); return 'held'; }
    const say = (one: string | null): ReturnType<typeof api.ask> => api.ask(askPage.id, words, askKey, one, standing, second?.page ?? null, files);
    let r = await say(to);
    // The only one there was has gone since they were read: the words are kept all the same, for the one that comes.
    if (r.error === 'NOT_CONNECTED' && to && !aisOf(await api.apps().catch(() => apps ?? []), null).length) r = await say(null);
    const ok = await went(r, to);
    if (ok) setBringing(true);
    return ok;
  };
  /** Said over what is open: the AI that has it hears it, and it waits for it again. Ended meanwhile, it is said anew. */
  const sayMore = async (a: Ask, words: string, files: readonly File[]): Promise<Went> => { const r = await api.say(a.id, words, files); return r.error === 'NOT_FOUND' ? sayTo(words, a.app ?? a.for ?? null, null, files) : went(r, a.app ?? null); };
  const asksNow = useRef(asksAgain); asksNow.current = asksAgain;
  // Said before they were in: kept now that they are, and the work comes back with it.
  useEffect(() => {
    const h = me?.person ? heldAsk(sessionStorage) : null; if (!h) return;
    void (async () => {
      const files = h.files ? await givenOf(h.page) : [];
      // Without a picture that was given with them, the words are not what was said: they stay in the line.
      const r = files.length < (h.files ?? 0) ? null : await api.ask(h.page, h.words, h.key, null, null, null, files);
      if (!r?.ask) { notify({ title: 'That did not go through', line: h.words }); return; }
      keepDraft(h.page, ''); if (h.files) void keepGiven(h.page, []); told.again(); await openAsk({ ...r.ask, title: '', color: '' }, h.key); setAround('called'); setBringing(true);
      // The work may have the stage already, its asks read before this one was there.
      setTimeout(() => void asksNow.current());
    })();
  }, [me?.person?.email]);
  const mayTalk = withHermes ? ofMine || Boolean(others && page && (opens === page.id || copy)) : Boolean(asks?.may);
  const talkOf = (): void => { setSaying(null); setOver(true); setCurtain('open'); }, copied = (app: string): void => notify({ title: `Copied. Paste it in ${app}` });
  const connectAi = (): void => {
    // Signed out, nothing can be connected yet: one sign-in over the work, and back at it with the way to connect.
    if (me && !me.person) { if (!reach('connect', askPage ?? undefined)) begin('hello'); return; }
    if (!withHermes && ais && !ais.length) { setCurtain('closed'); setBringing(true); return; } setOver(false); begin('home');
  };
  /** Replies to a page's tiffin.ask() call, as the bridge waits for. */
  const answerPageAsk = (r: Pick<PageAskRequest, 'n' | 'to'>, m: { ok: boolean; body: unknown } | { held: true }): void => { try { r.to?.postMessage({ tiffin: 'answer', n: r.n, ...m }, '*'); } catch { /* the frame is gone */ } };
  /** Its words wait while they go to sign in, or for an AI: the sheet comes back with them. */
  const keepPageAsk = ({ id, key, words, label, ticket }: Pick<PageAskRequest, 'id' | 'key' | 'ticket'> & Proposed): void => holdPageAsk(sessionStorage, { page: id, key, words, ...(label ? { label } : {}), ...(ticket ? { ticket } : {}), at: Date.now() });
  /** The sheet is put away without sending (beside it, Escape, the system's back, or the page gone). One on its way is answered as it lands. */
  const cancelPageAsk = (why: 'CANCELLED' | 'NO_AI' | 'LEFT' = 'CANCELLED'): void => {
    const q = pageAskRef.current; if (!q) return;
    if (why === 'NO_AI') keepPageAsk(q); else if (why !== 'LEFT') holdPageAsk(sessionStorage, null);
    closeGate(gateFor(gates.current, q.id)); if (!q.sending) answerPageAsk(q, { ok: false, body: { error: why } });
    setPageAsk(null);
  };
  /** A page called tiffin.ask(): the page proposes, this gate decides whether the sheet may stand, and the person's tap alone sends. */
  const onPageAsk = (r: PageAskRequest): void => {
    const p = proposedOf(r.body), no = (error: string, more: object = {}): void => answerPageAsk(r, { ok: false, body: { error, ...more } });
    if (!p) { no('BAD_WORDS'); return; }
    if (!askPage || askPage.id !== r.id || !focus || closed) { no('OFF_STAGE'); return; }
    if (sheet.current) { no('BUSY'); return; }
    const now = Date.now(), gate = gateFor(gates.current, r.id), v = admit(gate, p.words, now);
    if (!v.ok) { if (v.error === 'DUPLICATE') answerPageAsk(r, { ok: true, body: v.answer }); else no(v.error, v.retryIn ? { retryIn: v.retryIn } : {}); return; }
    openGate(gate, now); setPageAsk({ ...r, ...p, at: now });
    // From here it waits for the person, not for 8 seconds.
    answerPageAsk(r, { held: true });
  };
  /** The person pressed Send: posted as them, to the AI on the sheet alone. */
  const sendPageAsk = async (): Promise<void> => {
    const q = pageAskRef.current, to = pageAskTo.to;
    if (!q || q.sending || !me?.person || !to || pageAskTo.gone) return;
    setPageAsk({ ...q, to_ai: to, sending: true, error: null });
    const r = await api.pageAsk(q.id, q.words, q.key, to, q.ticket, q.label), up = pageAskRef.current?.at === q.at;
    if (!r.ask) {
      if (up) setPageAsk({ ...q, to_ai: to, sending: false, ...(r.error === 'NOT_CONNECTED' ? { refused: to } : { error: whyNot(r.error) }) });
      else answerPageAsk(q, { ok: false, body: { error: r.error ?? 'refused' } });
      return;
    }
    sentOf(gateFor(gates.current, q.id), q.words, Date.now(), { ask: r.ask }); answerPageAsk(q, { ok: true, body: { ask: r.ask } });
    told.again(); if (!up) return;
    closeGate(gateFor(gates.current, q.id)); setPageAsk(null);
    // What was said is in the line at once, and read again as sayTo does.
    asksAdd(r.ask); setHere(r.ask.id); setNews(null); await asksAgain();
    // No AI hears it now: the talk says so, with the ways to one.
    if (r.heard === false) setSaying({ at: Date.now(), to: null, room: true });
  };
  // Proposed to someone not signed in, or with no AI: they are now, or have one, so the work comes back with the same sheet over it, and only their Send sends.
  const [backAsk, setBackAsk] = useState<HeldPageAsk | null>(null);
  useEffect(() => {
    const h = me?.person ? heldPageAsk(sessionStorage) : null; if (!h || pageAskRef.current) return;
    setBringing(false); setBackAsk(h); if (askPage?.id !== h.page) void api.lone(h.page, h.key).then((r) => { if (!r?.page) { setBackAsk(null); notify({ title: 'That page is not there now' }); return; } setProfile(false); setFocused({ line: [r.page], id: r.page.id, mine: true }); setOver(true); setCurtain('closed'); });
  }, [me?.person?.email, Boolean(ais?.length)]);
  useEffect(() => {
    if (!backAsk || askPage?.id !== backAsk.page || pageAsk) return;
    const { page: id, ...p } = backAsk; setBackAsk(null); setPageAsk({ ...p, id, n: 0, to: null, body: null, at: Date.now() });
  }, [backAsk, askPage?.id]);
  const spoken = visitor.may ? { may: true, mine: [], beside: [], shown: [] } : askPage && !askPage.draft && asks?.may && (!withHermes || unkept) ? (withHermes ? { ...asks, mine: [], shown: [], beside: [] } : unkept ? asks : { ...asks, held: undefined }) : null, turn = spoken && turnOf(spoken, newsOf, askFlip);
  mayTalkNow.current = mayTalk; sayNow.current = withHermes ? () => talkOver() : () => askOver();
  useEffect(() => { if (ofMine && page && hermes) void extras().then((x) => x.readAhead(page.id, hermes.seats.length > 0)); }, [ofMine, page?.id, hermes === null]);
  // The curtain or the profile laid over Focus ends it; More and the comments are the page's own and keep it.
  // Over the person's own page, where the place has agents, it comes down to talk with Hermes about that page (StageTalk.tsx): Focus stays, playing.
  useEffect(() => { if ((curtain !== 'closed' && !over) || profile) setFocused(null); }, [curtain, profile, over]);
  // The line goes with the work it is over.
  // Opened by its link, the work has the screen and every touch: what of the app stands over it waits for their hand to rest (Guest.tsx).
  const doorIs = useDoor(Boolean(visitor.may && focus && askPage && !askPage.draft && askPage.id === sharedPage), visitor.said, Boolean(saying));
  /** Back from a work a link brought them: first it is a card, with what others said and the line under its name; Back from that leaves. */
  const leaves = useRef((_stay?: boolean): boolean => false); leaves.current = (stay = false) => {
    if (!visitor.talk || visitor.ask || saying || !focus || framed || !page || page.draft || page.id !== sharedPage) { if (saying?.card) setSaying(null); if (!stay) outOfFocus(); return false; }
    setPausedOn(null); setSaying({ at: Date.now(), to: null, card: true }); return true;
  };
  // What they said me too to with no account is said as theirs once they have one.
  useEffect(() => { if (!me?.person) return; const l = heartsKept(localStorage); if (!l.length) return; keepHearts(localStorage, []); for (const id of l) void api.voteComment(id, 'up').catch(() => undefined); }, [Boolean(me?.person)]);
  const mute = !askPage || withHermes || Boolean(asks && asksOf === askPage.id && !asks.may && !visitor.may); useEffect(() => { if (saying && mute) setSaying(null); }, [saying, mute]);
  useEffect(() => { if (talking && !mayTalk && (withHermes || asks || !askPage)) setCurtain('closed'); }, [talking, mayTalk]);
  useEffect(() => { if (talking) return backCloses(() => setCurtain('closed')); }, [talking]);
  // Down over the home too, the system's back folds it, as Escape does.
  useEffect(() => { if (open && !over) return backCloses(() => setCurtain('closed')); }, [open && !over]);
  // Escape (the page's own, which the bridge hands up, or the keyboard's) opens the pause menu over it; the system's back leads out.
  // One Escape closes one thing, the topmost (docs/INTERACTION_SPEC.md §1.1): what lies over Focus (More, the comments, a maker,
  // Like's sign-in, the chapters, the player, the pause menu) hears it and closes itself; Focus stays.
  // The pause menu (Pause.tsx): of the one page it was opened over, so a turn or a way out puts it away.
  const reeling = reel !== null && (row !== null || tab === 'lounge') && !closed && reelMags.length > 0, reelWork = reeling ? reelMags.find((m) => m.key === reel) : undefined;
  // With no work on the screen the ground and what lies on it are the Lounge's own again, not the last work's.
  const onStage = staged.current = Boolean(focus || reeling);
  // A work that plays alone on the screen as long as a view is one they played, from wherever it was opened.
  const alone = closed ? undefined : focused ? page?.id : reelWork && workOf(reelWork).id;
  useEffect(() => {
    if (!alone?.startsWith('pg_')) return;
    const t = setTimeout(() => { if (!document.hidden) setPlays((r) => ({ ...r, [alone]: Date.now() })); }, VIEWED_AFTER);
    return () => clearTimeout(t);
  }, [alone]);
  useEffect(() => { if (onStage) return; const r = document.documentElement; footed.current = false; toned.current = ''; r.style.removeProperty('--tone'); for (const k of ['page', 'foot', 'more']) r.removeAttribute('data-light-' + k); }, [onStage]);
  const framed = Boolean((reeling && viewing && !focused) || framedFocus);
  /** The work that has the reel. */
  const reelPage = reelWork && workOf(reelWork), onScreen = focus ? page : reelPage, beheld = framedFocus ? page : reelPage, lit = onScreen ?? featured;
  // The cloth that comes down over it takes its light (cloth.ts).
  useEffect(() => { clothOver(lit?.cover, lit?.color); }, [lit?.cover, lit?.color]);
  /* The work's screen is about the work it stands on: its likes, comments, ⋯ and AI are that one's. */
  /* Between its own screen and the whole one the work grows from where it seatWas, and goes back there. In the hands over the reel it is the reel's own frame that grows. */
  const seatWas = useRef<{ framed: boolean; at: Bounds } | null>(null);
  useLayoutEffect(() => {
    // Left, it goes back into its card (Strip.tsx), from here.
    if (!reeling && !focused) { seatWas.current = null; return; }
    const stage = focused && (focused.view || !reeling), box = document.querySelector<HTMLElement>(stage ? '.player-stage' : '.reel'), work = stage || framed ? box : box?.querySelector<HTMLElement>('.leaf[data-rel="0"] .slot'), was = seatWas.current;
    if (!work || !box) { seatWas.current = null; return; }
    const at = { ...laidAt(work), r: framed && !side ? boundsOf(box).r : 0 }; seatWas.current = { framed, at };
    if (!was || was.framed === framed || !at.w || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    goes(work, was.at, at, at, framed ? 'back' : 'whole');
    if (!framed) dresses('whole', '.focus-pause, .focus-hand, .focus-sound, .reel-name');
  }, [framed, Boolean(focused), reeling]);
  const framedId = reeling && !focused ? reelPage?.id : undefined;
  useEffect(() => { if (framedId) setPick({ id: framedId, shelf: 'lounge' }); }, [framedId]);
  // The work's screen stands on its work whatever was opened over it and put away: its comments and its AI stay at its foot.
  const unpicked = framed && pick === null; useEffect(() => { if (framedId && unpicked) setPick({ id: framedId, shelf: 'lounge' }); }, [framedId, unpicked]);
  // Where they stop in a series is where its card stands when they are back.
  useEffect(() => { const tr = reelPage?.tr, id = reelPage?.id; if (tr && id && tr === run?.tr) setStops((s) => (s.get(tr) === id ? s : new Map(s).set(tr, id))); }, [reelPage?.id, run?.tr]);
  const [pausedOn, setPausedOn] = useState<string | null>(null), paused = Boolean((focus || reeling) && onScreen && !closed && pausedOn === onScreen.id);
  const pause = (): void => { if (onScreen) setPausedOn(onScreen.id); }, escNow = useRef(() => undefined as void);
  /**
   * Out of a work that has the whole screen, to its own (owner 01-02), however it came to the whole one: played again, read and its line followed from
   * there, and one more step back leads to where it was opened from, that work in sight.
   */
  const toOwn = (): void => {
    if (focus && !reeling) { if (leaves.current(true)) return; setFocused((f) => f && { ...f, view: 'seat', hand: undefined, direct: undefined }); }
    else if (focus || reeling) { viewed.current = false; setFocused(null); setViewing(true); }
    setPausedOn(null); restWork(); wakeWork();
  }, toOwnNow = useRef(toOwn); toOwnNow.current = toOwn;
  // The first Escape holds the work, the second leaves it. Drawn at once: two in the same breath are two, whoever had the keys.
  escNow.current = () => flushSync(pause);
  // The controls over it stand at their size for a while, then draw down (styles.css); a tap in the reel brings them out or puts them down.
  const [small, setSmall] = useState(false), wide = focus || (reeling && !framed);
  /** The hand draws the buttons down as it enters; a tap on the name shows it again for a while. */
  const keepSmall = useRef(false);
  useEffect(() => { setSmall(keepSmall.current); keepSmall.current = false; }, [wide, focus]);
  useEffect(() => { if (!wide || small) return; const t = window.setTimeout(() => setSmall(true), 3200); return () => clearTimeout(t); }, [wide, focus, small, reel]);
  /** The work stands back (setback.ts): called so; in the reel, while its rail is up. While they say what to change it has the screen, but over its line. */
  const backed = Boolean(focus && page && !closed && !paused && around === 'called'), backedNow = useRef(false); backedNow.current = backed && !saying;
  // The sheet goes with the page it was asked on, and whenever something else takes the stage (the line, the pause menu, set back).
  useEffect(() => {
    if (!pageAsk) return;
    if (!askPage || askPage.id !== pageAsk.id) cancelPageAsk('LEFT');
    else if (backed || paused || saying) cancelPageAsk('CANCELLED');
  }, [askPage?.id, backed, paused, saying, pageAsk?.at]);
  const pinned = Boolean((backed || saying) && spoken && !withHermes && ais?.some((a) => a.noticed) && asksOf === page!.id && up === page!.id && !game && !moved.has(page!.id) && !askFlip?.was && !pressedOf(faces.get(page!.id), spun));
  // A key that pressed the ⋯ goes on to the rail's own ⋯, which stands just there; a finger or a mouse leaves the keys to the page.
  const keyed = useRef(false), call = (e?: { detail: number }): void => { keyed.current = e?.detail === 0; setAround('called'); };
  useEffect(() => { if (backed && keyed.current) document.querySelector<HTMLElement>('.rail > :last-child')?.focus({ preventScroll: true }); keyed.current = false; }, [backed]);
  const ownPage = Boolean(askPage && mine.some((p) => p.id === askPage.id && !p.kept));
  // It is watched first (over.ts): what is said of it stands over the work as it happens, and is gone once it is read.
  const thing = turn && thingOf(turn), needed = Boolean(turn && (needsThem(turn) || (turn.ask && !turn.ask.by && wayOf(turn.ask, ais ?? []))));
  /** They turned to the page as it was: not where theirs is what another's was made from, and they have yet to play that. */
  const atWas = Boolean(turn?.turns && askFlip?.was && !(turn.ask?.by && !turn.ask.seen));
  /** The four faces their AI has before anything is made: it is met in the talk, by the button itself. */
  const last = spoken && lastOf(spoken.mine), stands = visitor.ask ? { is: 'on' as const, who: visitor.ask.app ?? null } : last ? { is: stateOf(last, ais), who: leftOf(last) ? null : last.app ?? last.told?.app ?? last.for ?? aiNow ?? null } : null;
  const atWork = turn?.is === 'waiting' || turn?.is === 'taken' || turn?.is === 'failed';
  /** It has just changed: the switch and what it was stand for it (Came.tsx), not a line. */
  const cameHere = Boolean(ownPage && askPage && (unkept || upped?.page === askPage.id || (cameLast && !cameLast.by && cameLast.made!.page === askPage.id && !cameLast.made!.check && (newsOf.has(cameLast.id) || cameLast.id === here))));
  const atFoot = !withHermes && !backed && ais && askPage ? 'door' : cameHere && !backed ? 'none' : overOf({ back: backed, was: atWas, may: Boolean(ais && askPage), thing, here: Boolean(turn && ((turn.ask && (newsOf.has(turn.ask.id) || turn.ask.id === here)) || (turn.held && turn.held.change === here))), read: sawThing });
  /** It is there to be read: a work with something of its own at the foot has no room for it (Pages.tsx clearFoot). */
  /** The way to have the work changed is there. */
  const saysHere = (withHermes ? mayTalk && seated && hears : spoken && atFoot === 'door') && !closed;
  const lineSeen = atFoot === 'line' && !game && roomy === page?.id;
  useEffect(() => { if (backed && !saying && thing) setSawThing(thing); }, [backed, !saying, thing]);
  useEffect(() => {
    if (!lineSeen || backed || !thing || atWas || needed) return;
    // Not from under the mouse, or the keys, on their way to it.
    let t = window.setTimeout(function gone() { if (document.querySelector('.focus-ask:has(:focus-visible)') || (matchMedia('(hover: hover)').matches && document.querySelector('.focus-ask > :hover'))) t = window.setTimeout(gone, 500); else setSawThing(thing); }, READ_MS);
    return () => clearTimeout(t);
  }, [lineSeen, backed, thing, atWas, needed]);
  /** Their Keep, seen to have gone through before the line goes. */
  const mates = me?.person && ais ? matesOf(ais, apps ?? [], asks) : null;
  const says = spoken && <AskBar on={spoken} ais={withHermes ? null : ais} to={aiNow} own={ownPage} wide={backed} news={newsOf} flip={askFlip} onSay={withHermes ? () => talkOver() : (words) => askOver(null, words)} onSpeak={hears && !withHermes ? () => askOver(null, undefined, true) : undefined} onShow={(a) => void showTo(a, true)} onConnect={connectAi} onCopied={copied} />;
  useEffect(() => { if (!paused) { setPausedOn(null); setCamera(null); } }, [paused]);
  // Into the work or out of it, nothing stays paused: the reel stands on the same page Focus did.
  useEffect(() => { setPausedOn(null); }, [focus]);
  // The camera over it (Camera.tsx), where the page on stage says how it can be looked at; 'going', the work runs meanwhile.
  const [camera, setCamera] = useState<'held' | 'going' | null>(null), [lens, setLens] = useState<{ id: string; lens: Lens | null } | null>(null), lensNow = lens && lens.id === page?.id ? lens.lens : null;
  /** What the page in Focus asks of the phone, and what it has (phone.ts). The ask covers nothing: the page plays on. */
  const [phone, setPhone] = useState<Shown>(NOTHING);
  /** A clip or a link's sheet lies over the page (Player.tsx). */
  const [clip, setClip] = useState(false);
  const sheet = useRef(false); sheet.current = paused || sharing !== null || Boolean(more) || Boolean(said) || Boolean((maker && !makerUnder) || treeUp || signing || phone.ask || saying || pageAsk) || noneIn || sheetOf;
  // The system's back closes that sheet first, too.
  /** The comments are put away: to what the work is, where they were opened from it. */
  const unsaid = useRef(() => undefined as void); unsaid.current = () => { setSaid(false); if (said === 'about') setMore(true); };
  const overIt = more ? 'more' : said ? 'said' : sheetOf ? 'sheet' : null, putAway = useRef(() => undefined as void); putAway.current = () => { if (said === 'about') { unsaid.current(); return; } setMore(false); setSaid(false); setSheetOf(false); setPick(null); };
  useEffect(() => (overIt ? backCloses(() => putAway.current()) : undefined), [overIt]);
  useEffect(() => {
    if (!focus) return;
    const esc = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !sheet.current && !playerUp()) {
        e.stopImmediatePropagation();
        if (wholeNow.current) { setFilled(false); return; }
        if (talkNow.current) { setCurtain('closed'); return; }
        // From within the column beside it, it shuts the column; from anywhere else it opens the menu, as in a game (owner 12-23).
        if ((e.target as Element | null)?.closest?.('.comments')) setColumn(false); else if (backedNow.current) setAround(null); else if (!e.repeat) escNow.current();
      }
    };
    addEventListener('keydown', esc, true);
    const undo = backCloses(() => { leaves.current(); });
    return () => { removeEventListener('keydown', esc, true); undo(); };
  }, [focus, Boolean(saying?.card)]);
  // The reel is a layer over the grid: Escape, the system's back and ✕ lead out of it, one at a time after what lies over it.
  const reelBack = Boolean(reeling && !focus && railUp && page);
  useSetBack(backed || reelBack, saying ? '.tk-bar' : '.place, .focus-ask', saying ? null : '.rail', `${page?.id} ${saying ? 1 : 0}`);
  useEffect(() => { if (reeling) return backCloses(() => leaveReelNow.current()); }, [reeling, viewing]);
  // On its side (useLie.ts): two fingers, R, or a line in what the work is. Back stands it first.
  const full = wide && !side && !closed && !withHermes, card = framed && !side && !closed && !withHermes, clear = !more && !said && !sheetOf && !sharing && !saying && !profile && !signing && curtain === 'closed' && !(maker && !makerUnder) && !treeUp;
  const { can: mayLie, lie, turn: turnWork, stand: standUp } = useLie({ full, card, may: clear && (framedFocus || reeling && !focus), onFull: () => { if (reeling) playView(); else setFocused((f) => f && { ...f, view: 'full' }); }, onCard: () => { if (reeling) setViewing(true); else outOfFocus(); } });
  /** The buttons stand in a row and the work under it (rowed.ts): there none of them has to draw down. */
  const rowed = useSyncExternalStore(onSize, () => wide && isRowed(innerWidth, innerHeight, { flat, slides: Boolean(onScreen?.slides), lie }));
  const ends = useSyncExternalStore(onSize, () => atEnds(innerWidth, innerHeight, { slides: Boolean(onScreen?.slides), lie }));
  useEffect(() => { setCalled(null); }, [focus, reel, framed]);
  const standNow = useRef(standUp); standNow.current = standUp;
  useEffect(() => (lie ? backCloses(() => standNow.current()) : undefined), [lie !== 0]);
  usePassTurn(reeling && !focus && clear && !paused ? (side ? '.held, .reel-name, .beside-hand, .beside-play, .beside-back' : '.held, .focus-say, .reel-name, .view button, .view-head, .view-said') : null);
  const workKey = useRef((_: KeyboardEvent): boolean => false); workKey.current = (e) => {
    if (!clear || focus || e.metaKey || e.ctrlKey || e.altKey || writing(e.target)) return false;
    if (e.key === 'Escape' && lie && !paused) { standUp(); return true; }
    if (e.key.toLowerCase() === 'r' && (full || card) && (framedFocus || reeling)) { turnWork(e.shiftKey ? -1 : 1); return true; }
    if (e.key.toLowerCase() === 'l' && reeling && !framed && !paused) { hearts(innerWidth / 2, innerHeight / 2); return true; }
    return false;
  };
  useEffect(() => { const on = (e: KeyboardEvent): void => { if (!e.repeat && workKey.current(e)) { e.preventDefault(); e.stopImmediatePropagation(); } }; addEventListener('keydown', on, true); return () => removeEventListener('keydown', on, true); }, []);
  useEffect(() => { if (reel === null) { viewed.current = false; setViewing(false); setRow(null); setRun(null); } }, [reel]);
  outOfReel.current = () => { if (framedFocus) { if (profile || sheet.current) return false; backNow.current(); return true; } if (!reeling || focus || profile || railUp || sheet.current) return false; if (framed) leaveReel(); else escNow.current(); return true; };
  /** Beside the work: another version of it stands there from now on; the reel plays the one it is, so an earlier one takes the stage over it. */
  const olderOf = (n: LineNode): void => {
    const was = n.version === null || (n.current && !(unkept && n.page_id === askPage?.id)) ? null : n.version;
    if (!framedFocus) { if (was === null || !reelPage) return; goneBy.current = []; setFocused({ line: [reelPage], id: reelPage.id, mine: Boolean(own) || undefined, view: 'seat', over: true }); setStood({ page: reelPage.id, version: was }); return; }
    if (was === null && focused?.over) { setStood(null); setFocused(null); return; }
    lineStep(n);
  };
  /** Another work of its family, or of the same hand: Back comes back to this one. */
  /** Another of the series stands here now, and from here on up and down go through it. Back still goes to where this one was opened from. */
  const hopped = useRef<string | null>(null);
  const hopTo = (from: PageInfo, id: string): void => {
    const tr = tiffinOf(from), p = partsOf(tr).find((x) => x.id === id); if (!p) return;
    setStops((s) => new Map(s).set(tr, id)); if (pick) setPick({ ...pick, id });
    if (reeling && reelWork) { const now = run?.tr === tr ? run : { key: reelWork.key, on: from.id, tr }; hopped.current = partKey(now, id); setRun({ ...now }); return; }
    if (focused) { setStood(null); setFocused({ ...focused, line: [p], id }); }
  };
  useLayoutEffect(() => { const k = hopped.current; if (k && reelMags.some((m) => m.key === k)) { hopped.current = null; reelHand.current?.to(k); } }, [reelMags]);
  /** The series a work is a part of, for its screen: which one it is, and the others. */
  const runOf = (p: PageInfo): RunOf | undefined => { const works = partsOf(tiffinOf(p)), at = works.findIndex((x) => x.id === p.id); return works.length > 1 && at >= 0 ? { name: p.tiffin, works, at, onHop: (id) => hopTo(p, id) } : undefined; };
  const kinTo = async (id: string): Promise<void> => {
    const from = focused, known = lounge.find((p) => p.id === id) ?? mine.find((p) => p.id === id), r = known ? { page: known, own: mine.some((p) => p.id === id && !p.kept) } : await api.lone(id);
    if (!r) { notify({ title: 'That page is not there now' }); return; }
    goneBy.current.push(from); setStood(null); setFocused({ line: [r.page], id, mine: r.own || undefined, view: 'seat' });
  };
  const backFromSeat = (): void => {
    if (!framedFocus) { leaveReel(); return; }
    const over = focused?.over, to = goneBy.current.pop();
    setStood(null);
    if (to !== undefined) { setFocused(to?.over ? null : to); return; }
    setFocused(null); if (over) { setViewing(false); setReel(null); }
  };
  const [bySame, setBySame] = useState<PageInfo[]>([]), seatedId = framed && side ? beheld?.id : undefined;
  useEffect(() => { setBySame([]); if (!seatedId || own || !beheld?.maker) return; let is = true; void api.maker(seatedId).catch(() => null).then((m) => { if (is && m) setBySame(m.pages.filter((p) => p.id !== seatedId).map((p) => lounge.find((x) => x.id === p.id) ?? ({ ...beheld!, ...p, likes: 0 }))); }, () => undefined); return () => { is = false; }; }, [seatedId]);
  useEffect(() => { if (framedFocus) return backCloses(() => backNow.current()); }, [framedFocus, focused?.id]);
  const backNow = useRef(backFromSeat); backNow.current = backFromSeat;
  const leaveReel = (): void => { restWork(); wakeWork(); if (viewed.current && !viewing) { viewed.current = false; setViewing(true); return; } setViewing(false); setReel(null); }, leaveReelNow = useRef(leaveReel); leaveReelNow.current = leaveReel;
  useReelTone(reeling && !focus, reel, tone);
  // The Lounge and Mine stand on the app's own ground (styles.css, data-floor). The page in Focus, or in the reel (InPlace.tsx), gives the ground behind it its colour.
  const showing = focus || reeling;
  const toFull = useFullScreen(stageFrame, () => toOwnNow.current());
  /** Over the whole screen of a phone (fullscreen.ts `useWhole`): the work in the hands has every edge, and the row is gone until the tab at its side brings it back (Whole.tsx). Another work begins in the row. */
  const [filled, setFilled] = useState(false), fills = Boolean(rowed && byApp() && !framed && !onScreen?.slides && !withHermes && !(page?.draft && visitor.may)), every = filled && focus && fills && !backed && !closed && !saying;
  const tight = useSyncExternalStore(onSize, () => !fiveFit(innerWidth, GL.q)) && fills && !ends;
  useEffect(() => { if (focus) return () => setFilled(false); }, [focus, page?.id]);
  useEffect(() => { if (filled && focus && !every) setFilled(false); }, [filled, focus, every]);
  const wholeNow = useRef(every); wholeNow.current = every && !paused;
  useWhole(every, () => setFilled(false));
  useEffect(() => {
    const r = document.documentElement;
    r.toggleAttribute('data-floor', !showing && !closed);
    footed.current = false;
    if (!showing) { r.style.removeProperty('--tone'); toned.current = ''; for (const k of ['page', 'foot', 'more']) r.removeAttribute('data-light-' + k); }
    else if (focus && page?.color) tone(page.color);
  }, [showing, focus, closed, page?.id]);
  const [shared, setShared] = useState<string | null>(null);
  /** The change of it that is on the stage and not kept yet: what they send is what they see (lounge-send.ts). */
  const seenNow = (p: PageInfo): Kept | null => (askPage?.id === p.id ? goesWith(unkept, earlier) : null);
  // A link its maker gave out says whose hand it came from, once, as it plays.
  const saidWho = useRef(false);
  useEffect(() => {
    if (saidWho.current || !sharedPage || !sharedKey || page?.id !== sharedPage || !page.maker || up !== sharedPage || !onScreen || closed || mine.some((p) => p.id === page.id && !p.kept)) return;
    saidWho.current = true; notify({ title: `${page.maker.name} sent you this`, who: page.maker, ms: 5200 });
  }, [page, up, closed, mine]);
  /** Whether a work of theirs plays for whoever has its link, as they last set it; the lists say it by its key. */
  const [links, setLinks] = useState<Record<string, boolean>>({});
  const linkTurn = useRef(new Map<string, Promise<{ key: string | null } | null>>());
  const levelOf = (p: PageInfo): Reach => { const w = isWaiting(p), goes = w ? mineNow(p).goes : undefined; return { at: isIn(p) || (w && goes === undefined) ? 2 : links[p.id] ?? Boolean(mineNow(p).key) ? 1 : 0, ...(goes === undefined ? {} : { goes }), ...((unkept && askPage?.id === p.id) || (askPage?.id !== p.id && mineNow(p).yours) ? { yours: true as const } : {}) }; };
  const linkTo = (p: PageInfo, open: boolean): void => {
    setLinks((l) => ({ ...l, [p.id]: open }));
    // One after the other: the last one pressed is how it stays.
    const turn = (linkTurn.current.get(p.id) ?? Promise.resolve(null)).then(() => api.link(p.id, open ? 'open' : 'stop')); linkTurn.current.set(p.id, turn);
    void turn.then((r) => {
      if (linkTurn.current.get(p.id) !== turn) return;
      setLinks(({ [p.id]: _, ...rest }) => rest);
      if (r) setMine((a) => a.map((x) => (x.id === p.id ? { ...x, key: r.key ?? undefined } : x))); else notify({ title: 'That did not go through', line: open ? 'Its link is still closed' : 'Its link is still open', color: p.color });
    });
  };
  /** What the link of the one shared will be, where it is closed until it goes. */
  const [willBe, setWillBe] = useState<{ of: string; key: string | null } | null>(null);
  const shutOf = (p: PageInfo): boolean => Boolean(ownOf(p)) && levelOf(p).at === 0;
  const urlOf = (p: PageInfo): string | null => { const its = mineNow(p), key = its.key ?? (willBe?.of === p.id ? willBe.key ?? undefined : undefined); return shutOf(p) && !key ? null : linkOf(location.origin, { id: p.id, ...(key ? { key } : {}) }); };
  /** A draft has no link until it is theirs: Share asks for that first. */
  const share = (): void => { if (!page) return; if (page.draft) return fork(); setSharing(page); if (shutOf(page)) void api.link(page.id, 'next').then((r) => setWillBe(r && { of: page.id, key: r.key })); };
  /** On the Home Screen (homescreen.ts): theirs opens there by their sign-in, so its link stays as it is. The sheet's own place in the history is the one the work's document takes: closed first, its way back would undo the opening. */
  const putHome = (p: PageInfo): void => {
    const how = pin(p.id, addressOf(p.id, 'page', ownOf(p) ? null : p.key ?? (p.id === sharedPage ? sharedKey : null)));
    // Kept whole by the browser and come back to, this document is where a back landed: the sheet over it closes as for any back (opener.ts).
    if (how === 'opened') return addEventListener('pageshow', () => dispatchEvent(new PopStateEvent('popstate', { state: history.state })), { once: true });
    const card = document.querySelector('.share-card i')?.getBoundingClientRect() ?? null; setSharing(null); if (how === 'here') toHome(p, card);
  };
  /** It went: the button they shared it from says so for a moment, and a link that plays it as it was before says that. */
  const wentOut = (p: PageInfo, how: string): void => {
    if (how === 'save') return;
    if (shutOf(p)) linkTo(p, true);
    setShared(p.id); window.setTimeout(() => setShared((x) => (x === p.id ? null : x)), SHARED_MS);
    if ((unkept && askPage?.id === p.id) || p.yours) notify({ title: how === 'x' ? 'Opened in X' : 'Link copied', line: 'It plays the page as everyone has it', color: p.color });
  };
  // The person's own page to the Lounge, or back (owner 12-13): the row turns at once, a refusal turns it back; the Lounge's shelf is asked again.
  const [sent, setSent] = useState<Record<string, boolean>>({});
  // A page the Lounge itself lists is in the Lounge, though the Lounge's own list carries no mark for it (opened from there or by a link). Of one of
  // their own Mine says it: the work an address names is held among the Lounge's too, to be shown (`stand`), wherever it is.
  const isIn = (p: PageInfo): boolean => sent[p.id] ?? (ownOf(p) ? ownOf(p)!.lounge === true : p.lounge === true || lounge.some((x) => x.id === p.id));
  /** Sent, and there by itself once tiffin's check of it passes (src/page/checks.ts); the lists say when it is. */
  const [waits, setWaits] = useState<Record<string, boolean>>({});
  const ownOf = (p: PageInfo): PageInfo | undefined => mine.find((x) => x.id === p.id && !x.kept);
  /** What Mine says of it now: the one on stage may be from before. */
  const mineNow = (p: PageInfo): PageInfo => ownOf(p) ?? p;
  const isWaiting = (p: PageInfo): boolean => !isIn(p) && (waits[p.id] ?? (mineNow(p).waits === true || mineNow(p).goes !== undefined));
  const placeOf = (p: PageInfo): { on: boolean; waits: boolean; goes?: number; asks?: boolean; onTap: () => void } => { const on = isIn(p), w = isWaiting(p), asks = !on && !w && waits[p.id] === undefined && p.asks !== undefined; return { on, waits: w, ...(w && p.goes ? { goes: p.goes } : {}), ...(asks ? { asks } : {}), onTap: () => send(p) }; };
  const send = (p: PageInfo, to_?: boolean): void => {
    const was = isIn(p), waited = isWaiting(p);
    const to = to_ ?? (!was && !waited);
    setSent((s) => ({ ...s, [p.id]: to })); setWaits((s) => ({ ...s, [p.id]: false }));
    const seen = to ? seenNow(p) : null;
    // Where their yes to it did not go through, nothing goes: never the one they are not looking at.
    void (seen ? yes(seen) : Promise.resolve(true)).then((ok) => (ok === null ? null : api.loungePage(p.id, to))).then((r) => {
      if (!r) { setSent((s) => ({ ...s, [p.id]: was })); setWaits((s) => ({ ...s, [p.id]: waited })); return; }
      if (r.lounge === 'waits' || r.lounge === 'no') setSent(({ [p.id]: _, ...rest }) => rest);
      if (r.lounge === 'waits') { setMine((a) => a.map((x) => { if (x.id !== p.id) return x; const { goes: _, ...rest } = x; return { ...rest, waits: true as const }; })); setWaits(({ [p.id]: _, ...rest }) => rest); window.setTimeout(() => setFresh((f) => f + 1), 60_000); }
      const says = sentSays(r, p.title); if (says) notify({ ...says, color: p.color });
      setFresh((f) => f + 1);
    });
  };
  /** Where it stands to the Lounge, for the one button that says it (stands.ts). */
  const standOf = (p: PageInfo): Stand => { const n = mineNow(p), w = isWaiting(p); return whereSays({ in: isIn(p), waits: w, ...(w && n.goes !== undefined ? { goes: n.goes } : {}), ...(n.rest !== undefined ? { rest: n.rest } : {}), ...(waits[p.id] === undefined && n.asks ? { asks: n.asks } : {}) }); };
  const whereTo = (p: PageInfo, does: Does): void => {
    const n = mineNow(p), left = does === 'hold' && n.goes !== undefined ? Math.max(1, n.goes - Date.now()) : does === 'on' ? n.rest : undefined;
    if (left === undefined) return send(p, does === 'send');
    // Held on its way, it keeps what it had left; let go on, it goes with that.
    const put = (to: { goes: number } | { rest: number }): void => setMine((a) => a.map((x) => { if (x.id !== p.id) return x; const { goes: _g, rest: _r, ...is } = x; return { ...is, ...to }; })), hold = does === 'hold';
    for (const f of [setSent, setWaits]) f(({ [p.id]: _, ...others }) => others);
    put(hold ? { rest: left } : { goes: Date.now() + left });
    void api.loungePage(p.id, !hold, true).then((r) => { if (!r) { put(hold ? { goes: Date.now() + left } : { rest: left }); notify({ title: 'That did not go through' }); } setFresh((f) => f + 1); });
  };
  // A work an agent just put up that goes to the Lounge by itself is told once on a device, with what stops it, and never over a work that
  // plays, nor over the one a link is about to open. One that stays in Mine asks nothing: its mark on the rail says so, and one press sends it.
  const watching = Boolean(focus || wanted.current), [switched, setSwitched] = useState<string | null>(null);
  useEffect(() => {
    if (watching) return;
    const told = new Set((localStorage.getItem(GOES_TOLD) ?? '').split(' ').filter(Boolean)), next = mine.filter((p) => p.goes !== undefined && !told.has(p.id) && p.id !== switched);
    if (next.length) localStorage.setItem(GOES_TOLD, [...told, ...next.map((p) => p.id)].slice(-200).join(' '));
    for (const p of next.slice(0, 3)) notify({ title: p.title, line: 'Going to the Lounge', color: p.color, ...(p.cover ? { cover: p.cover } : {}), ms: 8000, goes: p.id, stop: () => whereTo(p, 'hold') });
  }, [mine, watching, switched]);
  // The lists are read again once the next one has gone.
  useEffect(() => {
    const at = Math.min(...mine.flatMap((p) => (p.goes ? [p.goes] : [])));
    if (!Number.isFinite(at)) return;
    const t = window.setTimeout(() => setFresh((f) => f + 1), Math.max(5000, at - Date.now() + 5000));
    return () => clearTimeout(t);
  }, [mine]);
  // The person's own page taken away from its ⋯, wherever it was opened: from the Lounge back to Mine (shown there again if it was hidden), or into the
  // Trash (src/page/trash.ts, 30 days to bring it back from Profile → Trash). It leaves the stage and the shelves at once;
  // the notice says so once the server has done it, and undoes it; a refusal puts it back.
  const takeAway = (p: PageInfo, to: 'mine' | 'trash', hidden = false): void => {
    const trash = to === 'trash', was = { mine, lounge }, without = (a: PageInfo[]): PageInfo[] => a.filter((x) => x.id !== p.id);
    const again = (): void => { setFresh((f) => f + 1); void mineTiffins().then(setCovers); };
    setMore(false); setPick(null);
    setFocused(null);
    setLounge(without);
    if (trash) setMine(without); else setSent((s) => ({ ...s, [p.id]: false }));
    void (trash ? api.deletePage(p.id) : api.loungePage(p.id, false).then((ok) => (ok && hidden ? api.hidePage(p.id, false).then(() => true) : ok !== null))).then((ok) => {
      if (!ok) { setLounge(was.lounge); if (trash) setMine(was.mine); else setSent((s) => ({ ...s, [p.id]: true })); notify({ title: 'That did not go through' }); return; }
      // A page its address named is not stood on its shelf again.
      if (trash && named.current?.page.id === p.id) named.current = null;
      again();
      notify({ title: trash ? 'Moved to Trash' : 'Moved to Mine', line: 'Tap to undo', ms: 10_000, onTap: () => {
        void (trash ? api.untrash(p.id) : api.loungePage(p.id, true).then(() => (hidden ? api.hidePage(p.id, true) : true))).then(() => { if (!trash) setSent(({ [p.id]: _, ...rest }) => rest); again(); });
      } });
    });
  };
  const turnsTo = useRef<string | null>(null);
  useEffect(() => { const step = pages[at + 1]?.id === turnsTo.current ? 1 : pages[at - 1]?.id === turnsTo.current ? -1 : 0; if (turnsTo.current && step) { turnsTo.current = null; turner.current?.key(step); } }, [pages]);
  /** Turned to, beside the page on stage: where it does not stand there yet, it is put there first. */
  const turnTo = (id: string, step: 1 | -1, known: PageInfo | null = null, still = (): boolean => true): void => {
    if (pages[at + step]?.id === id) { turner.current?.key(step); return; }
    const from = page?.id, put = (p: PageInfo): void => { turnsTo.current = id; setFocused((f) => (f && f.id === from ? { ...f, line: pages.flatMap((x) => (x.id === from ? (step > 0 ? [x, p] : [p, x]) : x.id === id ? [] : [x])) } : f)); };
    if (known) { put(known); return; }
    void api.lone(id).then((r) => { if (!still()) return; if (!r) { notify({ title: 'That page is not there now' }); return; } if (r.own) setMine((a) => [r.page, ...a.filter((x) => x.id !== id)]); put(r.page); });
  };
  useEffect(() => { if (spinOff && page?.id === spinOff.page.id) setSpinOff(null); }, [page?.id]);
  /** The page on stage changed under the curtain: it comes in over the one playing, and every list that holds it names its new version. */
  const freshOn = (id: string, v: number): void => {
    setStood((s) => (s?.page === id ? null : s)); laid.current = '';
    const now = (a: PageInfo[]): PageInfo[] => a.map((p) => (p.id === id ? { ...p, changed: v } : p));
    setOwed((a) => (a?.page.id === id ? null : a));
    // The person's own, made from the work on stage, has been changed: it is the next page after that work, and turns in once it has drawn.
    if (spinOff?.page.id === id) {
      const p = { ...spinOff.page, changed: v }; setMine((a) => [p, ...a.filter((x) => x.id !== id)]);
      if (page?.id === spinOff.from) { turnsTo.current = id; setFocused((f) => (f ? { ...f, line: pages.flatMap((x) => (x.id === spinOff.from ? [x, p] : x.id === id ? [] : [x])) } : f)); }
      return;
    }
    turner.current?.fresh(id, v, () => { setMine(now); setLounge(now); setFocused((f) => (f && typeof f.line !== 'string' ? { ...f, line: now(f.line) } : f)); void living.again(id); });
  };
  /** Each list's works, where they stand, named as they are in what was just read. */
  const nameBy = (read: Parameters<typeof renamed>[1]): void => {
    const now = <P extends PageInfo>(a: P[]): P[] => renamed(a, read);
    if (named.current) named.current = { ...named.current, page: now([named.current.page])[0]! };
    setLounge(now); setFocused((f) => (f && typeof f.line !== 'string' ? { ...f, line: now(f.line) } : f));
  };
  useEffect(() => onNames(nameBy), []);
  /** Each list names its works anew where they stand, in the tongue asked for now; this one by its link too. The fronts turn once this one's has come: its place never stands empty. */
  const nameAnew = (p: PageInfo | undefined): void => {
    const was = asWritten();
    void Promise.all([feed('lounge').catch(() => []), p ? api.lone(p.id, p.key ?? null) : null]).then(async ([all, one]) => {
      if (asWritten() !== was) return;
      if (all.length) localStorage.setItem(LOUNGE, keepOf(all));
      const read = [...all, ...(one && !one.own ? [one.page] : [])], front = (all.find((x) => x.id === p?.id) ?? one?.page)?.cover;
      nameBy(read.map(({ cover: _c, ...x }) => x));
      await pictured(front && shotFor(front));
      if (asWritten() === was) nameBy(read);
    });
  };
  // The words of a work came while it plays: its name is in this device's tongue now, and Original language is in its ⋯.
  useEffect(() => onWords((id) => nameAnew(page?.id === id ? page : undefined)), [page?.id]);
  /**
   * Original language, under a work's name (About.tsx, Beside.tsx) and in the menu (More.tsx): every work as its maker wrote it, or in this device's tongue again. One that plays in it
   * turns where it stands. Another comes in over itself once it has drawn, a card once it is off stage (InPlace.tsx), and each list names its works anew.
   */
  const turnTongue = (p: PageInfo): void => {
    setEarlier(null); setStood(null); laid.current = '';
    playAsWritten(!asWritten());
    if (!turner.current?.tongue()) turner.current?.fresh(p.id, versionOf(p) ?? 0);
    nameBy(namesNow()); nameAnew(p);
  };
  /** What was last asked of Hermes. Gone on to something else, the person is told when it has come, and a tap leads to it. */
  const [owed, setOwed] = useState<Asked | null>(null), owes = Boolean(owed && !(over && page && (page.id === owed.page.id || copy?.id === owed.page.id)));
  useEffect(() => {
    if (!owed || !owes) return;
    let on = true, stop = (): void => {};
    const p = owed.page, open = (q: PageInfo): void => { setCurtain('closed'); setFocused({ line: [q], id: q.id, mine: true }); };
    void extras().then((x) => { if (on) stop = x.waitFor(owed, (came) => {
      if ('words' in came) { notify({ title: 'Hermes', line: came.words, color: p.color, ms: 10_000, onTap: () => { open(p); talkOver(); } }); return; }
      const q = { ...p, changed: came.at };
      setOwed(null); setSpinOff((s) => (s?.page.id === p.id ? null : s)); setMine((a) => [q, ...a.filter((y) => y.id !== p.id)]); setFresh((f) => f + 1);
      notify({ title: came.change, line: p.title, color: p.color, ms: 10_000, onTap: () => open(q) });
    }); });
    return () => { on = false; stop(); };
  }, [owed, owes]);
  /** A page kept in Living, or let go: the row says it at once, a refusal is said. */
  const keepIn = (p: PageInfo, on: boolean): void => { void living.keep(p.id, on, p.key ?? (p.id === sharedPage ? sharedKey : null)).then((ok) => { if (!ok) notify({ title: 'That did not go through' }); }); };
  // Marking needs an account: someone not signed in is brought to the curtain, where signing in is.
  const mark = (kind: keyof Marks, yes: boolean, of: PageInfo | null | undefined = page): void => {
    if (!of) return;
    // A draft is nobody's yet: Save, or a like, makes it theirs.
    if (of.draft && kind !== 'report') return fork();
    const page = of;
    if (!me?.person) { setMore(false); if (!reach(kind === 'like' ? 'like' : 'favorite', page)) begin('hello'); return; }
    const id = page.id, put = (y: boolean) => setMarks((m) => ({ ...m, [kind]: y ? [...m[kind].filter((x) => x !== id), id] : m[kind].filter((x) => x !== id) }));
    put(yes);
    if (kind === 'like' && yes) signal(id, LIKE);
    // Said once it is kept, never before: a refused mark goes back and says nothing (outside review 12-11).
    void api.mark(id, kind, yes, page.key ?? (id === sharedPage ? sharedKey : null)).then(() => { if (kind === 'report') notify({ title: 'Reported', line: page.title }); }, () => put(!yes));
  };
  // A report goes with its reason, signed in or not (src/page/report.ts); said once it is kept, as a mark is.
  const report = (reason: ReportReason): void => {
    if (!page) return;
    const id = page.id, title = page.title;
    void api.report(id, reason, page.key ?? (id === sharedPage ? sharedKey : null)).then(
      () => { setMarks((m) => ({ ...m, report: [...m.report.filter((x) => x !== id), id] })); notify({ title: 'Reported', line: title }); },
      () => notify({ title: 'Report not sent', line: title }));
  };
  const has = (kind: keyof Marks): boolean => Boolean(page && marks[kind].includes(page.id));
  /** A page made theirs opens once their own shelf has it. One a link brought as a draft is no page of the link's any more: what the link said of it stood before what Mine says. */
  const nowTheirs = (id: string): void => { if (named.current?.page.id === id) { named.current = null; shelfless.current = id; } wanted.current = id; setLoaded(false); setFresh((f) => f + 1); };
  // A Lounge page made the person's own (spec 12-11, Lounge Fork): kept 1:1 in Mine; Focus stays on it, now on Mine's shelf.
  const fork = (): void => {
    if (!page) return;
    if (!me?.person) { setMore(false); if (page.draft) pressKeep(localStorage, page.id); if (!reach('save', page)) begin('hello'); return; }
    const was = page;
    void (was.draft ? api.keep(was.id, toKeep.key) : api.fork(was.id, was.key ?? (was.id === sharedPage ? sharedKey : null))).then((r) => {
      if ('error' in r) { notify({ title: 'Not saved', line: `${was.title} · ${forkRefused(r.error)}`, color: was.color }); return; }
      signal(was.id, SAVE); setMore(false); nowTheirs(r.page);
    });
  };
  // Back from signing in for something at the work their link brought (opening/reach.ts): it is done once the work is there.
  const reached = useRef(false);
  useEffect(() => {
    if (reached.current || !me?.person || !marksIn || !focus || !page || page.id !== sharedPage) return;
    reached.current = true;
    const act = heldReach(sessionStorage, page.id);
    if (act === 'favorite') mark('favorite', true);
    else if (act === 'comments') talk?.onOpen();
    else if (act === 'details') { setTells(true); setMore(true); }
    else if (act === 'connect') setBringing(true);
    else if (act === 'follow') { const id = page.id; void api.follow(id, true).then(() => setMaker(id), () => notify({ title: 'That did not go through' })); }
  }, [me?.person?.email, marksIn, focus, page?.id]);
  // Back from signing in to like a page (P1-17): the like is kept now, on the page they asked for.
  const likedBack = useRef(false);
  useEffect(() => {
    if (!likedIn || likedBack.current || !me?.person || !marksIn) return;
    likedBack.current = true;
    setMarks((m) => ({ ...m, like: [...m.like.filter((x) => x !== likedIn), likedIn] })); signal(likedIn, LIKE);
    void api.mark(likedIn, 'like', true, likedIn === sharedPage ? sharedKey : null).catch(() => setMarks((m) => ({ ...m, like: m.like.filter((x) => x !== likedIn) })));
  }, [me?.person?.email, marksIn]);
  // Back from signing in on the way to make a Lounge page theirs: it is made theirs now, and opens in Focus. A draft is, only where Save was pressed on it here.
  const brought = useRef(false);
  useEffect(() => {
    if (!broughtIn || brought.current || !me?.person) return;
    brought.current = true;
    const theirs = (r: { page: string } | { error: string }): void => { if (!('error' in r)) nowTheirs(r.page); };
    void Promise.resolve(arriving).then((a) => {
      const draft = a && 'page' in a && a.page.draft ? a.page : null;
      if (!draft) return api.fork(broughtIn, broughtIn === sharedPage ? sharedKey : null).then(theirs);
      return pressedKeep(localStorage, broughtIn) ? api.keep(broughtIn, toKeep.key).then((r) => { theirs(r); if ('error' in r) notify({ title: 'Not saved', line: `${draft.title} · ${forkRefused(r.error)}`, color: draft.color }); }) : undefined;
    });
  }, [me?.person?.email]);

  /** The place one is on, pressed again: to its top, and from there it is asked for again, as a pull does. */
  const pressedAgain = (t: 'lounge' | 'mine'): void => { const el = listOn(document, LISTS[t]); if (el && el.scrollTop > 8) el.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); else pullsOn.current[t]?.renew(); };
  const stage = stageOf(curtain, panel);
  /** The mark: out of Focus, and to the strip's top. */
  // The logo leads home: to the Lounge, and on the Lounge back to its first card (P2-17, audit 2), as a feed's logo goes to the top.
  const [home, setHome] = useState(0);
  /** The Lounge of one kind, or all of it, from its top. */
  const toKind = (k: Kind | null): void => {
    setMenu(false); setIndexed(null); setMaker(null); setFocused(null); setReel(null); setRow(null); setTab('lounge');
    if (k === kind) { listOn(document, LISTS.lounge)?.scrollTo({ top: 0 }); return; }
    setKind(k); setOpening(false); cameTo.current = true;
  };
  const cameTo = useRef(false);
  useLayoutEffect(() => { if (cameTo.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) listOn(document, LISTS.lounge)?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.22, 1, .36, 1)' }); cameTo.current = false; }, [kind]);
  const inKind = kind !== null && tab === 'lounge';
  useEffect(() => (inKind ? backCloses(() => toKind(null)) : undefined), [inKind]);
  const savedOnes = [...mine.filter((p) => p.kept), ...lounge.filter((p) => marks.favorite.includes(p.id) && !mine.some((m) => m.id === p.id))];
  /** What an empty Mine begins with, and what of others stands in it (begins.ts). */
  const from = useMemo(() => leadOf(lounge), [lounge]), played = useMemo(() => playedOf(lounge, { ...read, ...plays }, new Set(mine.map((p) => p.id))), [lounge, read, plays, mine]);
  const ofOthers = <Rows of={[{ name: 'Played', works: played }]} onOpen={(line, id) => openReel(id, true, line)} />;
  /** Theirs, made from another's: that work opens, and what they would change is said over it. */
  const makeFrom = (p: PageInfo): void => { if (!me?.person) { begin('hello'); return; } setFocused({ line: [p], id: p.id }); askOver(); };
  const onMark = (): void => { if (tab === 'lounge' && !focused) { setHome((h) => h + 1); setOpening(false); } setReel(null); setFocused(null); setTab('lounge'); };
  // A cover plays the page it shows at once; its chapters join the line when they come, the page on stage among them.
  const playCover = (c: Cover, whole = false): void => { const p = pageOfCover(c); openReel(p.id, !whole || sideNow(), worksIn('.face[data-face="profile"] [data-key]', p)); if (c.count > 1) void chaptersIn(c.tr); };
  /** Mine's bench: something to say to a work of theirs, over it; and one version of it, over the one that plays. */
  const changeCover = (c: Cover): void => { const p = pageOfCover(c); setPick(null); setRailUp(false); setFocused({ line: [p], id: p.id, mine: true }); askOver(); };
  const versionOfCover = (c: Cover, n: LineNode): void => { const p = pageOfCover(c); playCover(c); if (n.current || n.version === null) return; goneBy.current = []; setFocused({ line: [p], id: p.id, mine: true, view: 'seat', over: true }); setStood({ page: p.id, version: n.version }); };
  /** A file they put up themself (upload.ts): once up it stands in Mine, a tap away; sent back, why is a tap away, for the agent that made it. */
  const uploading = useUpload((w) => {
    if (w.state === 'refused') { notify({ title: refusal(w.error) }); return; }
    if (w.state === 'back') { notify({ title: 'It came back', line: 'Copy why', ms: 10_000, onTap: () => void copySoon(Promise.resolve(w.said)) }); return; }
    setFresh((f) => f + 1);
    void mineTiffins().then((all) => {
      setCovers(all);
      const id = new URL(w.link, location.origin).searchParams.get('p'), c = all.find((x) => x.id === id || x.line?.some((l) => l.id === id));
      notify({ title: c?.subject ?? 'It is up', line: 'Play', color: c?.color, ms: 8000, onTap: () => (c ? playCover(c) : location.assign(w.link)) });
    });
  });
  // Past a tiffin's end in Mine: straight back to where the person came in from, or on to the tiffin beside it, in the order
  // the shelves stood in as Focus opened (what is played moves no shelf under it): one of its group, where their agent grouped them.
  const trail = useMemo(() => { const s = shelvesOf(covers); return [...s.recent, ...s.going, ...s.all].map((c) => c.tr); }, [focus]);
  const along = focused?.mine ? kinOf(trail.flatMap((tr) => covers.find((c) => c.tr === tr) ?? []), page?.tr) : [];
  const past = (step: 1 | -1): { was: Focused } | { cover: Cover } | null => {
    if (!focused?.mine) return null;
    if (focused.from?.step === -step) return { was: focused.from.was };
    if (focused.coming) return null;
    const cover = coverBeside(along, page?.tr, step);
    return cover && { cover };
  };
  const beyondMine = (step: 1 | -1): boolean => {
    const to = past(step), was = focused;
    if (!to || !was) return false;
    if ('was' in to) { setFocused(to.was); return true; }
    const c = to.cover, p = pageOfCover(c), from = { step, was };
    // Left on a chapter, its cover shows that one: it comes on at once and the others join when they come. Seen to its end, where to land is theirs to say.
    const now: Focused | null = c.count === 1 || c.seen < c.count ? { line: [p], id: p.id, mine: true, from, coming: c.count > 1 } : null;
    if (now) setFocused(now);
    if (c.count > 1) void chaptersIn(c.tr).then((s) => setFocused((f) => (f === (now ?? was) ? { ...entryOf<PageInfo>(s?.chapters.length ? s.chapters : [p], c, step), mine: true, from } : f)));
    return true;
  };
  const besideOf = (step: 1 | -1): Beside | null => {
    const to = pages[at + step] ? null : past(step);
    const q = pages[at + step] ?? (to && 'was' in to ? (to.was.line as PageInfo[]).find((p) => p.id === to.was.id) : undefined);
    if (q) return { title: q.title, ...(q.tr !== page?.tr ? { tiffin: { name: q.tiffin } } : {}) };
    return to && 'cover' in to ? { title: to.cover.title, tiffin: { name: to.cover.subject } } : null;
  };
  /** The reel's works above and below the one it stands on. */
  const reelBeside = (step: 1 | -1): Beside | null => { const m = reelWork && reelMags[reelMags.indexOf(reelWork) + step]; return m ? { title: workOf(m).title } : null; };
  const ways = focused && page ? { prev: besideOf(-1), next: besideOf(1) } : { prev: null, next: null };
  // The tiffin a turn would lead into is asked for as its way shows, so the turn does not wait.
  const ahead = ([1, -1] as const).map((s) => { const to = pages[at + s] ? null : past(s); return to && 'cover' in to ? to.cover.tr : ''; }).join(' ');
  useEffect(() => { for (const tr of ahead.split(' ')) if (tr) void chaptersIn(tr); }, [ahead]);
  // Over a page in Focus, the page stands whole under the curtain's lip, its own top in sight.
  const pushed = stage === 'pushed' ? `translateY(calc(${bottom}px${talking ? '' : ' - var(--safe-top)'} + 12px))` : 'none';
  /** The menu was opened from the grid, where no rail stands: it carries the rail's own actions too. */
  const onGrid = !focus && !reeling;
  /** What has just changed of their own work, for as long as they stay with it: what it was, and who can see it (Came.tsx). */
  const cameNow = ((): Came | null => {
    const p = askPage; if (!p || !ownPage || standing !== null || asksOf !== p.id) return null;
    const by = (a?: Ask | null): Partial<Came> => (a ? { said: a.said ?? a.words, app: a.app, model: a.model, thinking: a.thinking, at: a.ended } : {}), refused = (): false => { notify({ title: 'That did not go through' }); return false; };
    const own = async (of: Parameters<typeof api.onlyMine>[1]): Promise<boolean> => { const change = await api.onlyMine(p.id, of); if (!change) return refused(); shownBefore(change); setUpped(null); await asksAgain(); setLineNews((x) => x + 1); return true; };
    if (unkept) {
      const a = allOf(asks!).find((x) => x.made?.change === unkept.change), of: Came = { of: unkept.change, ...by(a), ...(unkept.said ? { said: unkept.said } : {}), ...(unkept.app ? { app: unkept.app } : {}), ...(unkept.model ? { model: unkept.model, thinking: unkept.thinking } : {}), ...(unkept.at ? { at: unkept.at } : {}), picture: askFlip?.picture, up: false, onUp: async () => { const r = await api.change(p.id, unkept.change, 'keep'); if (r) { setUpped({ page: p.id, came: of, at: r.version && r.before ? { version: r.version, before: r.before } : { change: unkept.change } }); setUndone(null); settled(p.id); setLineNews((x) => x + 1); } await asksAgain(); return r ? true : refused(); } };
      return of;
    }
    if (upped?.page === p.id) return { ...upped.came, up: true, onUp: () => own(upped.at) };
    const a = cameLast, made = a?.made; if (!a || a.by || !made || made.page !== p.id || made.version === null || made.check || !(newsOf.has(a.id) || a.id === here)) return null;
    const there = isIn(p) || isWaiting(p), go = async (up: boolean): Promise<boolean> => { send(p, up); return true; };
    if (a.page !== p.id || typeof made.before !== 'number') return { of: a.id, ...by(a), picture: askFlip?.picture, stand: { at: standOf(p), onDo: (does) => whereTo(p, does) }, onUp: go };
    const at = { version: made.version, before: made.before };
    return { of: a.id, ...by(a), picture: askFlip?.picture, up: there, onUp: (up) => (up || sent[p.id] ? go(up) : own(at)) };
  })();
  useEffect(() => { setUpped(null); setWasOn(false); }, [askPage?.id]);
  /** Only them, whoever has its link, or everyone: everyone's is open to its link too. */
  const reachTo = (p: PageInfo, to: Level): void => {
    const now = levelOf(p), all = to > 1;
    // Kept back, it is said whatever stands here: one that waits for its check must not go.
    if (!all || now.at < 2) send(p, all);
    if (now.at < 2 || !all) { const open = links[p.id] ?? Boolean(mineNow(p).key); if (open !== to > 0) linkTo(p, to > 0); }
  };
  const reachOf = (p: PageInfo) => (to: Level, remix: boolean): void => { reachTo(p, to); if (to) void api.allowRemix(p.id, remix).catch(() => notify({ title: 'That did not go through' })); };
  /** On a phone the ⋯ of any place is what the work is, one screen; what has no place on it yet is a press on the name away. */
  const aboutIt = more === true && !side && !tells && page?.id.startsWith('pg_') === true && !page.journal;
  /** Its details rise over the work where it plays, and it plays on: whole, on its card, or first in the Lounge as wide as the screen. Elsewhere its picture stands. */
  const aboutLounge = useMemo(() => { if (!aboutIt || reeling || focus || tab !== 'lounge' || !page || page.id !== stand) return false; const r = document.querySelector(`.strip .card[data-page="${page.id}"]`)?.getBoundingClientRect(); return Boolean(r && r.width > innerWidth * .6 && r.top > 0 && r.top < innerHeight * .3); }, [aboutIt, reeling, focus, tab, page?.id]);
  const aboutLive = aboutIt && !page?.slides && (aboutLounge || ((reeling || focus) && onScreen?.id === page?.id));
  const own = page && on === 'mine' && page.id.startsWith('pg_') && !page.kept;
  const inLounge = page ? isIn(page) : false;
  /** The line to say what to change, from behind the ⋯: over the work that plays, or from a card, which is opened for it. */
  const askHere = says && !withHermes ? () => { setMore(false); askOver(); } : undefined,
    askCard = page && !withHermes && page.id.startsWith('pg_') && !page.journal && (own || page.spins) ? () => { const q = pick; setMore(false); setPick(null); setRailUp(false); setFocused({ line: q?.shelf ?? [page], id: page.id }); askOver(); } : undefined;
  // What people say is under every page the Lounge shows, the person's own among them (src/marks/comments.ts `open`).
  const commentable = page && !page.draft && (page.id.startsWith('pg_') ? inLounge : on === 'lounge');
  const countOf = (p: PageInfo): number => counts[p.id] ?? p.comments ?? 0;
  const turnColumn = (): void => { setCurtain('closed'); setColumn((c) => (c ? false : 'read')); };
  const talk = page && commentable ? { count: countOf(page), onOpen: (from?: 'about') => { if (guestAsks('comments', page)) return; if (!panel) setSaid(from ?? true); else if (focused || (column && about?.id === page.id)) turnColumn(); else { setTalked(page.id); setCurtain('closed'); setColumn('read'); setRailUp(false); } } } : undefined;
  /** The work the column beside the stage is about: Focus's, or in the Lounge the one whose rail asked for it, else the one that plays; none on Mine. */
  const about = closed ? undefined : focused ? (commentable ? page : undefined) : tab === 'lounge' ? lounge.find((p) => p.id === (talked ?? stand)) : undefined;
  const beside = Boolean(panel && column && about && curtain === 'closed' && !profile && !maker);
  shut.current = () => { if (beside) setColumn(false); return beside; };
  slash.current = () => { if (!about) return false; if (reach('comments', about)) return true; setColumn('write'); document.querySelector<HTMLInputElement>('.comments input')?.focus(); return true; };
  /** A work on a maker's page is opened over it: along the Lounge where it stands there, seen first or played at once. */
  const ofMaker = (line: PageInfo[], id: string, seen: boolean): void => {
    const p = line.find((x) => x.id === id); if (!p) return;
    setMakerUnder(true); openReel(id, seen, line.length > 1 ? worksIn('.maker [data-page]', p).map((x) => line.find((y) => y.id === x.id) ?? x) : line);
  };
  const sayOf = (p: PageInfo): { count: number; on: boolean; onTap: () => void } => ({ count: countOf(p), on: beside, onTap: () => { if (panel) turnColumn(); else { setPick({ id: p.id, shelf: 'lounge' }); setSaid(true); } } });
  const makerActs = {
    acts: { liked: (p: PageInfo) => marks.like.includes(p.id), onLike: (p: PageInfo) => mark('like', !marks.like.includes(p.id), p), comments: countOf, onComments: (p: PageInfo) => (side ? ofMaker([p], p.id, true) : sayOf(p).onTap()) },
    onMenu: (id: string) => { setPick({ id, shelf: 'lounge' }); setMore(true); }, onOpen: (line: PageInfo[], id: string) => ofMaker(line, id, true), onPlay: (line: PageInfo[], id: string) => ofMaker(line, id, false),
    // The page steps under once what is pressed is there to stand over it: one that is asked for first takes a moment.
    onGrown: (ids: string[], id: string) => { const then = playGrown(ids, id); if (then) void then.then(() => setMakerUnder(true)); else setMakerUnder(true); }, onLine: (p: PageInfo) => { lineUnder(p); setMakerUnder(true); },
  };
  /** Whose page it is, as far as this device knows by the work it was opened from; the person's own, with what of theirs is not in the Lounge. */
  const ofWhom = (id: string): { from?: PageInfo; who?: { name: string; picture: string }; mine?: { works: PageInfo[]; stand: (p: PageInfo) => Stand; onWhere: (p: PageInfo, does: Does) => void } } => {
    const from = [page, beheld, ...lounge, ...mine].find((p) => p?.id === id) ?? undefined, own = mine.some((p) => p.id === id && !p.kept), node = theLine?.nodes.find((n) => n.page_id === id && n.maker);
    if (own && asMe) return { from, who: asMe, mine: { works: mine.filter((p) => !p.kept && !p.journal && !isIn(p)), stand: standOf, onWhere: whereTo } };
    return { from, who: from?.maker ?? (node?.maker ? { name: node.maker, picture: node.face ?? '' } : undefined) };
  };
  /** Back from somebody's page or an open source project's: to the project they were gone to from, as it stood, to the settings, or to the work it was opened from. */
  const leaveMaker = (): void => {
    if (libStood && libStood.url !== maker) { setMaker(libStood.url); return; }
    if (fromSet.current === maker) setProfile(true); fromSet.current = null;
    const w = about0.current; about0.current = null; if (w) { setPick(w.pick); setMore(true); }
    setMaker(null);
  };
  const countNow = (id: string, n: number): void => setCounts((c) => ({ ...c, [id]: n }));
  const asMe = me?.person ? { name: me.person.name, picture: me.person.picture } : null;
  // A new account's first agent (one-agent.ts): alone on the screen, with nothing playing under it.
  if (me?.person && bringsOne({ needsAgent: me.needsAgent, guest, curtain, profile: Boolean(profile) })) return <OneAgent onPerson={() => setProfile(true)} onIn={(m) => { setMe(m); notify({ title: 'Connected' }); }}
    face={me.person.picture ? <img className="face-me" src={me.person.picture} alt="" referrerPolicy="no-referrer" /> : <span className="face-me" aria-hidden="true">{me.person.name.slice(0, 1)}</span>} />;
  /** Where the person stands for a page's tiffin.ask(): signed out, their AIs still read, none connected, or one to send to. */
  const pageAskStatus: PageAskStatus = !me ? 'loading' : !me.person ? 'signed-out' : ais === null || !apps ? 'loading' : pageAskTo.to ? 'ready' : 'no-ai';
  const way = steps.hello!.choices?.[0];
  /** The birth date and the agreement stand where the sign-in stood, over the curtain that holds them. */
  const joins = curtain === 'open' && me?.joining && !me.person ? turns[turns.length - 1]?.step : undefined, joining = joins === 'born' || joins === 'agree' ? steps[joins]!.body : null;
  /** Play on the work's screen: the same frame grows over the whole screen. */
  const playView = (): void => { viewed.current = true; setViewing(false); }, intoHands = (): void => { if (reelPage) setFocused({ line: row || !lounge.some((p) => p.id === reelPage.id) ? reelMags.map(workOf) : 'lounge', id: reelPage.id }); };
  /** The hand, on the work's own screen: the whole screen and into the work in one press, and back here with the next. */
  const touchFramed = (): void => (framedFocus ? setFocused((f) => f && { ...f, view: 'full', hand: true }) : intoHands());
  const playFramed = (): void => (framedFocus ? setFocused((f) => f && { ...f, view: 'full' }) : !side && broad(beheld) ? turnWork() : playView());
  /** The earlier version that stands on a work's screen, and what was said for it. */
  const older = framed && standing !== null ? theLine?.nodes.find((n) => n.page_id === beheld?.id && n.version === standing) : undefined, saidOf = older ? older.words ?? older.changed ?? undefined : beheld?.subtitle;
  const reelIs = { lie, onFace: (id: string, b: boolean) => setFaces((f) => (f.get(id) === b ? f : new Map(f).set(id, b))), turn: pageTurn, playing: focused && !focused.view ? page?.id : undefined, hand: reelHand, onTone: tone, onMove: () => setRailUp(false), onRail: (id: string, at?: Tap): void => { if (framed) playView(); else tapped(id, at); }, onOpen: (id: string): void => { if (framed) playView(); else setFocused({ line: row ? reelMags.map(workOf) : 'lounge', id }); } };
  return <PutUp.Provider value={me?.person ? uploading.send : null}><div className="app" inert={Boolean(signing && way || joining)} style={framed && !side && beheld ? { '--wash': beheld.color } as CSSProperties : undefined} data-lie={lie || undefined} data-pinning={pinning && page?.id === pinning.id ? '' : undefined} data-focus={focus ? '' : undefined} data-view={framed ? '' : undefined} data-side={framed && side ? '' : undefined} data-flat={flat ? '' : undefined} data-reel={reeling ? '' : undefined} data-said={said && framed && !side ? '' : undefined} data-alone={doorIs === 'none' && !paused ? '' : undefined} data-visit={doorIs && !paused ? '' : undefined} data-row={rowed ? '' : undefined} data-ends={rowed && ends ? '' : undefined} data-fills={fills ? '' : undefined} data-tight={tight ? '' : undefined} data-whole={every ? '' : undefined} data-small={wide && !rowed && (doorIs ? doorIs !== 'up' : small) && !railUp && !paused ? '' : undefined} data-reel-rail={reeling && railUp ? '' : undefined} data-taken={taken ? '' : undefined} data-chrome={(focus ? paused || !around : reeling && !railUp) && !more && !said && !sheetOf ? 'off' : undefined} data-back={backed || reelBack ? '' : undefined} data-room={focus && page && ((rowed && atFoot === 'door') || doorIs || (page.draft && visitor.may) || (!game && roomy === page.id)) ? '' : undefined} data-game={game ? '' : undefined} data-hands={game && hands ? '' : undefined} data-saying={saying ? '' : undefined}>
    {/* The work's own picture, spread far out of focus behind its screen. */}
    {framed && !side && beheld?.cover && <Wash picture={beheld.cover} light={document.documentElement.dataset['look'] === 'light'} />}
    <div className="scene" data-behind={stage === 'pushed' && !talking ? '' : undefined} data-under={stage === 'pushed' && talking ? '' : undefined} data-beside={stage === 'beside' || beside ? '' : undefined} inert={stage === 'pushed' || aboutLounge} style={{ transform: pushed, borderRadius: curtain === 'open' ? 24 : 0, transitionDuration: curtain === 'closed' ? '220ms' : curtain === 'peek' ? '720ms' : '280ms' }}>
      <div className="stage">
        {/* In Focus the feed behind it is out of reach: Tab and screen readers stay on the page and its rail (audit 2 P2-3). */}
        <div className="cube" ref={cube} data-turning={turning || undefined} inert={((focus || framedFocus) && !taken) || undefined} style={{ transform: cubeTransform(rest, cubeAngle(drawn)), '--cube-ms': `${CUBE_MS}ms` } as CSSProperties}>
          {/* The Lounge, first: its works in rows, the one scrolled to playing. A tap on one opens the reel; there a slow press breaks through into Focus. */}
          <div className="face" data-face="lounge" data-on={tab === 'lounge' ? '' : undefined} inert={tab !== 'lounge'} style={{ transform: faceTransform(rest, tab === 'lounge', 'lounge') }}>
            {loaded && <Pull ref={(p) => { pullsOn.current.lounge = p; }} of={LISTS.lounge} onAgain={renewed} />}
            <Strip key={`${home} ${kind ?? ''}`} opening={opening} quiet={focus || (more && pick !== null && !reeling && !aboutLounge) || row !== null || indexed !== null || menu || maker !== null || (curtain !== 'closed' && !panel) || Boolean(profile) || paused || tab !== 'lounge' || unknown || signing !== null || goodUp} magazines={endlessMags} lead={{ liked: (p) => marks.like.includes(p.id), onLike: (p) => mark('like', !marks.like.includes(p.id), p), comments: countOf, onComments: (p) => sayOf(p).onTap() }} since={since} onSpread={(p) => lineUnder(p)} onPlay={playGrown} playing={focused && !reeling ? page?.id : undefined} onMaker={setMaker} onStage={setStand} news={(p) => isNews(p, seen)} onMenu={(id) => { setPick({ id, shelf: 'lounge' }); setMore(true); }}
              row={reelMags} reel={reeling && !row ? reel : null} onReel={(key) => (reel === null ? openReel(key, false) : reelAt(key))} onView={(key) => openReel(key, true)} seat={() => seatWas.current?.at} reeling={reelIs}
              empty={loaded && <First busy={false} onGo={() => begin(me?.person ? 'home' : 'hello')} ko={ko} />} />
          </div>
          {lives && <div className="face" data-face="living" data-on={tab === 'living' ? '' : undefined} inert={tab !== 'living'} style={{ transform: faceTransform(rest, tab === 'living', 'living') }}>
            {tab === 'living' && <Suspense fallback={null}><Living kept={living} awake={!focused && (curtain === 'closed' || panel > 0) && !profile} onOpen={(line, id) => setFocused({ line, id, living: true })} own={mine.filter((p) => !p.kept)} onKeep={(p) => keepIn(p, true)}
              empty={loaded && <First busy={false} onGo={() => begin('home')} ko={ko} />} /></Suspense>}
          </div>}
          {/* Mine: the person's own, reached only by the pill. */}
          <div className="face" data-face="profile" data-on={tab === 'mine' ? '' : undefined} inert={tab !== 'mine'} style={{ transform: faceTransform(rest, tab === 'mine', 'mine') }}>
            {loaded && <Pull ref={(p) => { pullsOn.current.mine = p; }} of={LISTS.mine} onAgain={renewed} />}
            <Rests on={tab === 'mine' || turning} of={[mine, covers, told.list, theirs, yoursAll, othersAll, made, lounge, looked, shows, uploading.going, me, loaded, ko, sent, links, played, marks]}><MineCovers own={mine.filter((p) => !p.kept)} stands={(p) => ({ ...standOf(p), open: levelOf(p).at > 0 || p.goes !== undefined })} onWhere={whereTo} onSwitch={(id) => { setSwitched(id); if (id) setNotes((q) => (q.some((n) => n.goes === id) ? q.filter((n) => n.goes !== id) : q)); }} covers={covers} asks={told.list} ais={theirs} yours={yoursAll} others={othersAll} made={made} lounge={lounge} looked={looked} stage={focused?.mine || row ? page?.tr : undefined} awake={tab === 'mine' && !focused && !row && !tree && !menu} here={tab === 'mine'} clear={(curtain === 'closed' || panel > 0) && !profile && !more && !said && !row} onCover={playCover} onMore={(id) => { setPick({ id, shelf: bayOf(id) }); setMore(true); }} onChange={changeCover} onVersion={versionOfCover} onOpen={(chapters, id) => { const p = chapters.find((x) => x.id === id); if (p) openReel(id, true, chapters.length > 1 ? chapters : worksIn('.face[data-face="profile"] [data-key]', p)); }} onLine={lineUnder} playing={focused || row ? page : undefined} shows={shows} onShown={(done) => (done ? setShows(false) : void mineTiffins().then(setCovers))}
              upload={me?.person ? <UploadButton going={uploading.going} onFile={uploading.send} /> : undefined}
              rows={played.length ? ofOthers : undefined} first={from} begins={loaded && me && from ? (at) => <Begins at={at} lead={from} lounge={lounge} here={tab === 'mine'} onMake={makeFrom} onOpen={(line, id) => openReel(id, true, line)}>{played.length ? ofOthers : undefined}</Begins> : undefined}
              empty={loaded && me && <First busy={false} onGo={() => begin(me?.person ? 'home' : 'hello')} ko={ko} />} /></Rests>
          </div>
        </div>
        {/* Opened from any other list, the reel stands over that one: the same reel, along its works. */}
        {reeling && row && <div className="reel-over" inert={(focus && !taken) || undefined}><Reel {...reelIs} onMenu={reelIs.onRail} magazines={reelMags} start={reel!} quiet={focus || (maker !== null && !makerUnder) || (curtain !== 'closed' && !panel) || Boolean(profile) || paused || signing !== null} news={() => false} onAt={reelAt} onStage={setStand} box={reelBox} /></div>}
        {focus && !framed && page?.cover && !page.slides && !closed && <Wings key={page.cover} picture={page.cover} />}
        {focused && page && !closed && <div className="player-stage">
          <Pages axis="x" pages={pages} at={at} onAt={(i) => { const p = pages[i]; if (p) setFocused((f) => (f ? { ...f, id: p.id } : f)); }} covered={(stage === 'pushed' && !talking) || sharing !== null || Boolean(more) || Boolean(said) || Boolean(profile) || noneIn} goes={!game && Boolean(more || said) && !((stage === 'pushed' && !talking) || sharing !== null || profile || noneIn)} under={curtain === 'open' || stage === 'pushed' || Boolean(maker || (signing && signing.Page !== KeepSheet) || treeUp) || sheetOf || clip} onPhone={setPhone} paused={paused} looked={camera === 'going'} onLens={(id, l) => setLens({ id, lens: l })} onFirst={first} flip={flip} turning={pageTurn} focus
            onFace={(id, b) => setFaces((f) => (f.get(id) === b ? f : new Map(f).set(id, b)))}
            onSpin={(going) => setSpun(going ? faces.get(page.id) === true : null)}
            onUp={setUp} onTone={tone} onOut={outOfFocus} onMoved={(id, yes) => setMoved((s) => { if (s.has(id) === yes) return s; const n = new Set(s); if (yes) n.add(id); else n.delete(id); return n; })} onNamed={(yes) => setSelfNamed(yes ? page.id : null)} onRoom={setRoomy} onTap={() => { if (withHermes) call(); else if (!reeling) { setSmall((v) => !v); setTitled((n) => n + 1); } }} onAway={() => setAround(null)} game={game} onHand={inHand} foot={`${ais?.length ?? '-'} ${turn?.is ?? ''} ${around} ${atFoot}`} onPlay={(id) => setGames((g) => (g.has(id) ? g : new Set(g).add(id)))} hand={turner} onBeyond={focused.mine ? beyondMine : undefined} onPageAsk={onPageAsk} handed={reeling && !withHermes} />
        </div>}
        {/* Set back, the work is a way back to itself: a press gives it the screen again, a sweep along it turns to the next one. */}
        {/* What their AIs noticed in it, where they saw it: on the work set back, for as long as the page stands as it opened, and never over a game. */}
        {pinned && !paused && !talking && <Pins key={page!.id} ais={ais!} held={saying ? aiNow : undefined} onPick={askOver} />}
        {backed && !saying && <BackTo title={page!.title} onBack={() => setAround(null)} onTurn={(step) => turner.current?.key(step)} />}
        {reelBack && <BackTo down title={page!.title} onBack={() => setRailUp(false)} onTurn={(step) => reelHand.current?.go(step)} />}
        {closed && <Shut why={closed} onLounge={toLounge} again={closed === 'unanswered' ? { onTap: askAgain, going: asking } : undefined} signIn={closed === 'private' && me && !me.person ? wayBack(me, sharedPage!) : undefined} />}
      </div>
      {indexed && <Index at={indexed} hidden={reel !== null || Boolean(focused)} works={{ all: lounge, mine: mine.filter((p) => !p.kept), played, saved: savedOnes }} onClose={() => setIndexed(null)} onOpen={(which, id) => {
        const p = (which === 'mine' ? mine : [...lounge, ...mine]).find((x) => x.id === id); if (p) openReel(id, true, worksIn('.index [data-page]', p));
      }} />}
    {maker && (isSource(maker) ? <Library key={maker} url={maker} wide={side} hidden={makerUnder} was={libStood} out={me && !me.person ? () => signIn(`/?of=${maker.replace('https://github.com/', '')}`) : undefined} onClose={leaveMaker} onMaker={(id, stood) => { setLibStood({ url: maker, ...stood }); setMaker(id); }} {...makerActs} /> : <Maker key={maker} page={maker} known={lounge} {...ofWhom(maker)} wide={side} signIn={me?.person ? null : me?.google || me?.test ? () => { const p = [page, ...lounge, ...mine].find((x) => x?.id === maker); setMaker(null); if (!reach('follow', p)) begin('hello'); } : undefined} hidden={makerUnder} onClose={leaveMaker} {...makerActs} />)}
      <Header tab={closed ? 'none' : tab as Tab} news={backs.length > 0 || good !== null} living={lives} fresh={told.shown.filter((a) => !a.seen && a.id !== lent?.id).length} onTab={(t) => { if (t === tab && t !== 'living' && !closed && !focused && !indexed && !maker && reel === null && !row) { if (kind && t === 'lounge') toKind(null); else pressedAgain(t === 'lounge' ? 'lounge' : 'mine'); return; } if (closed) unshut(); setIndexed(null); if (maker && reel !== null) leaveReel(); about0.current = null; setMaker(null); setFocused(null); setTab(t === 'lounge' || t === 'living' ? t : 'mine'); }} onMark={onMark} me={me} kind={inKind ? kind : null} menu={menu} onMenu={() => setMenu((o) => !o)} onLeave={() => toKind(null)} onPerson={() => { setProfile(true); if (!me) void who.now(); }} />
      <DrawerSheet open={menu} held={drawer ?? fromHand(lounge)} kind={kind} news={[...backs.map((x) => ({ ...x, id: x.work })), ...(good ? [{ ...good, id: good.page }] : [])]} played={played} saved={savedOnes} wide={side} onKind={toKind} onClose={() => setMenu(false)}
        onNews={() => { setMenu(false); if (backs.length) setCalls((n) => n + 1); else setGoodUp(true); }} onList={(at) => { setMenu(false); setIndexed(at); }} onOpen={(at, id) => { setMenu(false); openReel(id, true, at === 'played' ? played : savedOnes); }}
        onSettings={() => { setMenu(false); setProfile(true); }}
        onLib={(l) => { setMenu(false); openSource(l); }} onPerson={(id) => { setMenu(false); setMaker(id); }} onNew={() => { setMenu(false); setOver(false); setCurtain('open'); }}
        onFind={() => { flushSync(() => { setMenu(false); setIndexed(tab === 'mine' ? 'mine' : 'all'); }); document.querySelector<HTMLInputElement>('.index-find input')?.focus({ preventScroll: true }); }} />
      {/* Beside the page in Focus (owner 2026-12-20: the icon rail, not a long menu): Like, the Lounge, Share, Turn over, ⋯; away until a tap (owner 12-21, `chrome`). */}
      {framed && side && beheld && <BesideWork key="beside" onSource={openSource} run={runOf(beheld)} page={beheld} viaKey={beheld.key ?? (beheld.id === sharedPage ? sharedKey : null)} line={theLine && unkept && beheld.id === askPage?.id ? { ...theLine, nodes: [...withHeld(theLine.nodes, beheld.id, unkept)] } : theLine} version={standing} own={Boolean(own)} plays={beheld.views} covers={framedFocus} liked={has('like')} onLike={() => mark('like', !has('like'))} saved={has('favorite')} onSave={() => mark('favorite', !has('favorite'))}
        onShare={beheld.journal || lent ? undefined : () => share()} shared={shared === beheld.id} reported={has('report')} onReport={() => { if (!framedFocus) setPick({ id: beheld.id, shelf: 'lounge' }); setMore('report'); }} onTrash={own ? () => { goneBy.current = []; takeAway(beheld, 'trash'); } : undefined}
        onBack={backFromSeat} onPlay={playFramed} onTouch={touchFramed} onMaker={beheld.maker ? () => setMaker(beheld.id) : undefined} others={bySame}
        reach={own && !beheld.journal ? levelOf(beheld) : undefined} onReach={reachOf(beheld)}
        written={on !== 'mine' && (asWritten() || beheld.tongue || turnedHere(beheld.id)) ? { on: asWritten(), onTap: () => turnTongue(beheld) } : undefined}
        comments={commentable ? { count: countOf(beheld), thread: () => <Comments docked bare page={beheld} me={asMe} onClose={() => undefined} onCount={(n) => countNow(beheld.id, n)} onNeedSignIn={() => begin('hello')} /> } : undefined}
        talkTo={says && !withHermes ? { stands, draft: goesOn || !askPage ? '' : draftOf(askPage.id), app: aiNow ?? ais?.[0]?.name ?? null, onSay: () => askOver(), onSpeak: hears ? () => askOver(null, undefined, true) : undefined } : undefined}
        came={cameNow ?? undefined} was={wasOn} onWas={setWasOn} onVersion={olderOf} onRestore={bringVersion} onWork={(id) => void kinTo(id)} onWhole={() => lineUnder(beheld)} />}
      {framed && !side && beheld && <WorkView page={beheld} came={cameNow ?? undefined} was={wasOn} onWas={setWasOn} said={saidOf} liked={has('like')} onLike={() => mark('like', !has('like'))} talk={talk} onBack={() => (said ? unsaid.current() : backFromSeat())} onMore={() => setMore(true)} onPlay={playFramed} onTouch={touchFramed} onMaker={beheld.maker ? () => setMaker(beheld.id) : undefined}
        onRestore={own && older ? () => bringVersion(older) : undefined} onShare={beheld.journal || lent ? undefined : () => share()} shared={shared === beheld.id} />}
      {trees.map((t) => <TreeOf key={t.n} page={t.page} viaKey={t.page.key ?? (t.page.id === sharedPage ? sharedKey : null)} news={`${lineNews} ${t.page.id === askPage?.id ? unkept?.change ?? '' : ''}`} held={t.page.id === askPage?.id && unkept ? unkept : heldIn(covers, t.page.id)} me={asMe} hidden={treeUnder || t !== tree || Boolean(maker && !makerUnder)}
        onBack={leaveTree} onVersion={(n) => void fromTree(n.page_id, n.version === null || n.current ? null : n.version)} onWork={(id) => void fromTree(id, null)} onPlay={(n) => void fromTree(n.page_id, n.version === null || n.current ? null : n.version, true)} onMaker={setMaker} />)}
      {focus && page && !closed && <Rail page={page} liked={has('like')} onLike={() => mark('like', !has('like'))}
        said={talk}
        onFork={on === 'lounge' && forkable('lounge', page.id) ? fork : undefined}
        publish={own && !page.journal ? placeOf(page) : undefined}
        onShare={page.journal || lent ? undefined : () => share()} shared={shared === page.id} onTurn={faces.has(page.id) ? () => setFlip((f) => f + 1) : undefined} turned={pressedOf(faces.get(page.id), spun)}
        onChapters={hasChapters(many) ? () => setSheetOf(true) : undefined} versions={standsOn(lined) ?? (page.pile ? undefined : pileIn(page, theLine))} onSpread={() => lineUnder(page)}
        onTalk={mayTalk && withHermes ? () => talkOver() : undefined}
        onMore={() => setMore(true)} />}
      {/* Where the page stands in its tiffin and the ways on from it, at the foot, with the rail (Place.tsx). */}
      {focus && page && !closed && (withHermes || backed) && <Place page={own ? { ...page, subtitle: undefined, maker: undefined } : toldOf(page)} named={selfNamed === page.id} {...ways} onMaker={() => setMaker(page.id)} onTurn={(step) => turner.current?.key(step)} lined={Boolean(lined)} onAll={lined ? () => lineUnder(page) : hasChapters(many) || along.length > 1 ? () => setSheetOf(true) : undefined}
        {...(whole && whole.tiffin.id === page.tr ? barOf(whole.chapters, page.id) : { at: -1, n: many })} line={focused?.living ? living.items?.find((i) => i.id === page.id)?.short : undefined} />}
      {(focus || reeling) && sheetOf && onScreen?.tr && <ChapterSheet page={{ ...onScreen, tr: onScreen.tr }} known={lineOfCover(covers.find((c) => c.tr === onScreen.tr))} kind={covers.find((c) => c.tr === onScreen.tr)?.kind} count={chapterCount(onScreen.tr, covers, lounge)} looked={looked} onClose={() => setSheetOf(false)}
        onOpen={(chapters, id) => { setSheetOf(false); if (!focus) return openReel(id, false, chapters); setFocused({ line: chapters, id, mine: focused?.mine }); }} />}
      {/* The reel's: the same see-through rail (owner 2026-12-20: "오른쪽에 투명도 있게 ... 4개"), with Open where Turn over stands, and the work's place, whose ways are up and down. */}
      {reeling && !focus && railUp && page && <Place page={toldOf(page)} prev={reelBeside(-1)} next={reelBeside(1)} at={-1} n={1} onTurn={(step) => reelHand.current?.go(step)} onMaker={() => setMaker(page.id)} />}
      {!focus && railOn && pick && page && !closed && <Rail key={pick.id} leaving={!railUp} page={page} liked={has('like')} onLike={() => mark('like', !has('like'))} said={talk}
        onFork={on === 'lounge' && forkable('lounge', page.id) ? fork : undefined}
        publish={own && !page.journal ? placeOf(page) : undefined}
        onShare={page.journal || lent ? undefined : () => { share(); setRailUp(false); }} shared={shared === page.id}
        onSpread={lineUnder} onOpen={() => { const q = pick; setRailUp(false); setFocused({ line: q.shelf, id: q.id }); }}
        onMore={() => setMore(true)} arrive={tap} />}
      {focus && page && !closed && !paused && <PhoneLit key={page.id} on={phone.on} no={phone.no} onAgain={(of) => turner.current?.phone.again(of)} onStop={(of) => turner.current?.phone.stop(of)} />}
      {/* Over a work that has the whole screen, in the reel as in Focus: Back and More at the top, the hand in the corner of the foot and Pause beside it. */}
      <button className="focus-exit held tap" type="button" aria-label="Back" data-on={focus || reeling ? '' : undefined} tabIndex={focus || reeling ? 0 : -1} aria-hidden={!focus && !reeling} onClick={() => { if (lie) return standUp(); if (focus) { if (leaves.current() || viewing) return; } if (reeling) leaveReel(); }}><i><Back /></i></button>
      {rowed && !framed && !paused && onScreen && !closed && <><i className="focus-dock" aria-hidden="true" />{ends && <i className="focus-dock" data-far="" aria-hidden="true" />}{/* Its place in the row is kept while it is not known whether the work may be changed, and where it may not. */}{!saysHere && me?.person && !withHermes && !doorIs && !page?.draft && <i className="focus-none" aria-hidden="true"><Pen /></i>}</>}
      {showing && !framed && !paused && (canFull() && !fills
        ? <button className="focus-turn held tap" type="button" aria-label="Full screen" data-on="" onClick={(e) => { e.currentTarget.blur(); toFull(); }}><i><FullScreen /></i></button>
        : <button className="focus-turn held tap" type="button" aria-label="Turn" aria-pressed={flat} data-on="" onClick={() => setFlat((f) => !f)}><i><Wide /></i></button>)}
      <button className="focus-pause held tap" type="button" aria-label="Pause" data-on={(focus || reeling) && onScreen && !closed ? '' : undefined} tabIndex={focus || reeling ? 0 : -1} aria-hidden={!focus && !reeling} onClick={pause}><i><Halt /></i></button>
      {/* The hand: into the work, as a slow press let go does; pressed again, back to where it was pressed. A work a link opened is in the hands from the first, and turns in the line it is in.
          Paused it stays in its corner, and a press goes on in the hands: From the start never stands where it stood (12-29). */}
      {!framed && (reeling ? reelPage : focus && !withHermes && !closed && page) && <button className="focus-hand held tap" type="button" aria-label="Touch the work" aria-pressed={focus && !paused} data-calls={called !== null && called === reelPage?.id && !focus ? '' : undefined} onClick={() => {
        if (paused) { setPausedOn(null); setAround(null); setRailUp(false); if (focus) return; }
        if (focused?.hand) return outOfFocus();
        if (focus && !reeling && page) return openReel(page.id, false, pages);
        if (focus || !reelPage) return setFocused(null);
        keepSmall.current = true; intoHands();
      }}><i><TouchHand /></i></button>}
      {reeling && !framed && !focus && !railUp && !paused && <div className="reel-ways held" data-on="" role="group" aria-label="Works">{([-1, 1] as const).map((d) => <button key={d} type="button" aria-label={d < 0 ? 'Previous' : 'Next'} title={d < 0 ? 'Previous' : 'Next'} disabled={!reelBeside(d)} onClick={() => { setPausedOn(null); reelHand.current?.go(d); }}><UpDown down={d > 0} /></button>)}</div>}
      {/* In the hands no words lie on the work: its name stands only beside it. */}
      {focus && !reeling && !rowed && !withHermes && !backed && page && !closed && !cameNow && <button key={`${page.id} ${titled}`} className="reel-name tap" type="button" ref={nameAway} onClick={() => setMore(true)}><b>{titleParts(toldOf(page).title).name}</b></button>}
      {reeling && !framed && !railUp && reelPage && (!focus && (!rowed || called === reelPage.id) || reelPage.paid) && (() => { const p = toldOf(reelPage), nth = runOf(reelPage), gone = focus || (rowed && called !== p.id); return <button key={`${p.id} ${titled}`} className="reel-name tap" type="button" ref={nameAway} data-paid={p.paid ? '' : undefined} data-gone={gone ? '' : undefined} tabIndex={gone ? -1 : undefined} onAnimationEnd={(e) => { if (e.animationName === 'name-away') setCalled(null); }} onClick={() => tapped(p.id)}><b>{titleParts(p.title).name}</b>
        {(p.maker || nth) && <span>{p.maker && <>{p.maker.picture ? <img src={p.maker.picture} alt="" referrerPolicy="no-referrer" /> : <i aria-hidden="true" style={{ background: tintOf(p.maker.name) }}>{p.maker.name.slice(0, 1)}</i>}{p.maker.name}</>}{nth && <em>{nth.at + 1} / {nth.works.length}</em>}</span>}<Paid by={p.paid} /></button>; })()}
      {/* Over the work alone. Set back, what is the app's stands around it: the line under it has what it was, and the rail its place in the Lounge and Share, which this lay on (12-29). */}
      {cameNow && focus && !backed && !framed && !closed && !paused && !saying && <>{cameNow.picture && <><Over picture={cameNow.picture} on={wasOn} className="focus-over" /><Was key={cameNow.of} picture={cameNow.picture} className="focus-was" on={wasOn} onOn={setWasOn} over={cameNow.of} /></>}<Tell key={`tell ${cameNow.of}`} came={cameNow} className="focus-tell" over /></>}
      {page?.draft && focus && !backed && !framed && !closed && !paused && !saying && !more && me && !me.person && curtain === 'closed' && <KeepIt page={page} from={visitor.from} onKeep={fork} />}
      {/* The way to say what to change: their own AIs, joined to the work (Door.tsx), or Hermes, as the curtain comes down (StageTalk.tsx). */}
      {saysHere && (withHermes ? <button className="focus-say tap" type="button" aria-label="Say what to change" onClick={() => { setPausedOn(null); talkOver(true); }}><i><Voice size={18} /></i></button> : visitor.talk && !visitor.ask ? <VisitDoor said={visitor.said} others={visitor.others} onPress={() => { setPausedOn(null); askOver(); }} /> : <Door to={aiNow} ais={ais ?? []} waits={Boolean(!saying && askPage && draftOf(askPage.id))} stands={stands} calls={goesOn} onPress={() => { setPausedOn(null); askOver(); }} onHold={hears ? (y) => { feel('tick'); askOver(null, undefined, true, false, y); } : undefined} />)}
      {/* What may be said to the work, and how that stands, in one line between the ✕ and the ⋯: over the work as it happens, and under it once it is set back. */}
      {says && atFoot === 'line' && !paused && !talking && <div className="focus-ask">{says}</div>}
      {/* While the rail is away, the way to it whatever the page does with its taps (owner 12-23: a game in Mine never gave it back). */}
      {(focus || (reeling && !railUp)) && onScreen && !closed && <Volume className="focus-sound held" way={rowed ? (ends ? 'up' : lie === -1 ? 'left' : 'right') : lie || beside || stage === 'beside' ? null : 'right'} away={Boolean((game && hands) || paused || more || every)} />}
      {/* The whole screen, in the row beside Sound: into the hands in the same press. */}
      {fills && showing && onScreen && !paused && !closed && <button className="focus-full held tap" type="button" aria-label="Full screen" data-on="" onClick={() => { setFilled(true); if (!focus) { keepSmall.current = true; intoHands(); } }}><i><FullScreen /></i></button>}
      {every && !paused && <Whole lie={lie} onOut={() => setFilled(false)} onPause={pause} />}
      <button className="focus-more held tap" type="button" aria-label="More" data-on={(focus || (reeling && !railUp)) && onScreen && !closed ? '' : undefined} data-news={(turn && dotOf(turn, lineSeen || cameHere, sawThing)) || (spoken && !withHermes && ais?.some((a) => a.noticed)) ? '' : undefined} tabIndex={focus || reeling ? 0 : -1} aria-hidden={!focus && !reeling} onClick={(e) => { setPausedOn(null); if (focus && withHermes) call(e); else if (focus) setMore(true); else if (reelPage) { setPick({ id: reelPage.id, shelf: 'lounge' }); setMore(true); } }}><i><Ellipsis /></i></button>
      {heart && <i key={heart.n} className="like-here" aria-hidden="true" style={{ left: heart.x, top: heart.y }} onAnimationEnd={() => setHeart(null)}><Heart on size={72} /></i>}
      {paused && onScreen && <Pause under={Boolean(camera && lensNow)} onCamera={lensNow ? () => setCamera('held') : undefined} onResume={() => setPausedOn(null)} onRestart={() => { setPausedOn(null); if (focus) turner.current?.again(); else reelFrame()?.contentWindow?.postMessage({ tiffin: 'again' }, '*'); }} onLeave={toOwn} />}
      {paused && camera && lensNow && <Camera lens={lensNow} look={(eye) => turner.current?.look(eye)} running={camera === 'going'} onRun={(on) => setCamera(on ? 'going' : 'held')} onBack={() => setCamera(null)} />}
    </div>
    {stage === 'pushed' && <button className="curtain-back" type="button" aria-label="Back to the page" data-sound="none" style={{ top: bottom }} onClick={() => setCurtain('closed')} />}
    <Curtain dye={hue} ko={ko} first={firstVisit && !over} docked={panel > 0} state={curtain} steps={over && page ? { over: { lines: [], body: !withHermes ? <AskTalk key={(asks && allOf(asks)[0]?.as) ?? page.id} onShow={(a, on) => void showTo(a, on)} onTurn={(a) => { setCurtain('closed'); turnTo(a.made!.page, 1); }} onHide={(a) => void api.hideAsk(a.id).then(() => { told.again(); return asksAgain(); })} title={page.title} own={mine.some((p) => p.id === page.id && !p.kept)} on={asks} apps={apps} flip={askFlip} onKeep={(k) => void keep(k)} onUndo={(k, again) => void undo(k, again)} undone={undone?.page === page.id ? undone.change : null} onSay={(words) => askOver(null, words)} onStop={(a) => void api.stopAsk(a.id).then(() => { told.again(); return asksAgain(); })}
        onBack={cameLast?.made!.version && cameLast.page === page.id ? async (a, again) => { const at = await api.bringBack(page.id, { version: a.made!.version! - (again ? 0 : 1) }); if (at === null) { notify({ title: 'That did not go through' }); return false; } freshOn(page.id, at); return true; } : undefined}
        onConnect={connectAi} onCopied={copied} /> : <Suspense fallback={null}><StageTalk page={copy ?? page} waiting={ofMine && <Waiting k={unkept ?? undefined} gone={undone?.page === page.id && undone.change.change !== unkept?.change ? undone.change : null} flip={askFlip} onKeep={(k) => void keep(k)} onUndo={(k, again) => void undo(k, again)} />} onSpin={ofMine || copy ? undefined : () => spin(page)} behind={copy !== null} awake={talking} hears={hears} hear={hear} onAsked={setOwed} hermes={hermes} onFresh={freshOn} onConnect={() => setProfile('hermes')} onFail={(why = 'That did not go through') => notify({ title: why })}
        onOpen={(p) => { setCurtain('closed'); setFresh((f) => f + 1); setFocused({ line: [p], id: p.id }); }} /></Suspense> } } : told.list.length ? { ...steps, home: { ...steps.home!, body: <><AskList list={told.list} ais={theirs} onOpen={(a) => void openAsk(a)} />{steps.home!.body}</> } } : steps} turns={over && page ? OVER : turns} over={over && page ? page.title : undefined} onState={setCurtain} onAnswer={answer} onBack={back} onBottom={setBottom} />
    {noneIn && <OneAgent onBack={() => { wasOut.current = false; setBringing(false); }} />}
    {saying && askPage && !mute && <TalkOver key={saying.at} mates={mates} onConnect={() => { unsay(); connectAi(); }} page={askPage.id} title={titleParts(askPage.title).name} color={askPage.color} cover={askPage.cover} own={ownPage} full={!framed} on={visitor.talk ? { may: true, mine: visitor.ask ? [visitor.ask] : [], beside: [], shown: [] } : asks} guest={visitor.talk} ais={ais ?? []} to={aiNow} words={saying.words} hears={hears} speak={saying.speak} held={saying.held} room={saying.room} onMiss={(why) => notify({ title: missSaid(why) })} onWhere={(title) => notify({ title })} pageKey={askKey} seen={me?.person ? seenLast.current.filter((x) => x !== askPage.id) : null} bring={saying.bring}
      onTo={(to) => setSaying((s) => s && { ...s, to })} onSay={sayTo} onMore={sayMore} onStop={(a) => visitor.ask ? visitor.stop() : void api.stopAsk(a.id).then(() => { told.again(); return asksAgain(); })} onGive={async (a, to) => went(await api.askTo(a.id, to), to)} onPutAway={(app) => void api.putNotice(askPage.id, app).then(asksAgain)} onCopied={copied} onRefused={(why) => notify({ title: askMiss(why, null) })} onPlay={() => { unsay(); if (framed) playFramed(); }} {...(unkept ? { onUndo: () => { setSaying(null); void undo(unkept, false); } } : {})} card={saying.card} onClose={saying.card ? leaveCard : unsay} />}
    {visitor.cloth}
    {said && page && <Comments under={framed && !side} page={page} me={asMe} onClose={() => unsaid.current()} onCount={(n) => countNow(page.id, n)} onNeedSignIn={() => { setSaid(false); if (!reach('comments', page)) begin('hello'); }} />}
    {beside && about && <Comments key={`said ${about.id}`} docked write={column === 'write'} page={about} me={asMe} onClose={() => setColumn(false)} onCount={(n) => countNow(about.id, n)} onNeedSignIn={() => { if (!reach('comments', about)) begin('hello'); }} />}
    {aboutIt && page && <About onAsk={onGrid ? askCard : askHere} live={aboutLive} key={`about ${runOf(page) ? page.tr : page.id}`} run={runOf(page)} onSource={openSource} page={toldOf(page)} viaKey={page.key ?? (page.id === sharedPage ? sharedKey : null)} own={Boolean(own)} liked={has('like')} onLike={() => mark('like', !has('like'))} saved={has('favorite')} onSave={() => mark('favorite', !has('favorite'))}
      onShare={page.journal || lent ? undefined : () => share()} shared={shared === page.id} reported={has('report')} onReport={() => setMore('report')} onTrash={own ? () => { goneBy.current = []; takeAway(page, 'trash'); } : undefined}
      onBack={() => setMore(false)} onPlay={() => { const q = pick; setMore(false); if (framed && beheld?.id === page.id) playFramed(); else if (!focus && !reeling) { setPick(null); setRailUp(false); setFocused({ line: q?.shelf ?? [page], id: page.id }); } }}
      onMaker={page.maker ? () => { fromAbout(); setMaker(page.id); } : undefined} onLine={() => lineUnder(page)} onDetails={() => { if (!guestAsks('details', page)) setMore('rest'); }} plays={page.views}
      lies={mayLie && (full || card) ? { on: lie !== 0, onTap: () => { setMore(false); turnWork(); } } : undefined}
      reach={own && !page.journal ? levelOf(page) : undefined} onReach={reachOf(page)}
      written={on !== 'mine' && (asWritten() || page.tongue || turnedHere(page.id)) ? { on: asWritten(), onTap: () => turnTongue(page) } : undefined} comments={talk ? { count: talk.count, onOpen: () => { setMore(false); talk.onOpen('about'); } } : undefined} />}
    {more && !aboutIt && page && <More reason={more === 'report'} from={onGrid ? 'card' : undefined} head={onGrid ? <CardRows page={page} liked={has('like')} onLike={() => mark('like', !has('like'))} said={talk && { count: talk.count, onOpen: () => { setMore(false); talk.onOpen(); } }}
        onFork={on === 'lounge' && forkable('lounge', page.id) ? fork : undefined} publish={own && !page.journal ? placeOf(page) : undefined}
        onShare={page.journal || lent ? undefined : () => { share(); setMore(false); }}
        onAsk={askCard} /> : undefined} onAsk={askHere} onBring={says && !withHermes && me?.person ? () => { setMore(false); askOver(null, undefined, false, true); } : undefined} onPast={!onGrid && !withHermes && asks && (asks.held || allOf(asks).length) ? () => { setMore(false); talkOf(); } : undefined} onLine={() => lineUnder(page)} onChapters={(focus || reeling && !framed) && hasChapters(many) ? () => { setMore(false); setSheetOf(true); } : undefined} onTurn={(focus || reeling && !framed) && faces.has(page.id) ? () => { setMore(false); if (focus) setFlip((f) => f + 1); else reelFrame()?.contentWindow?.postMessage({ tiffin: 'flip' }, '*'); } : undefined} handle={own && theLine && (focus || framedFocus) ? theLine.nodes.find((n) => n.page_id === page.id && n.version !== null && (standing === null ? n.current : n.version === standing))?.handle : undefined} page={page} favorite={has('favorite')} reported={has('report')} onClose={() => { setMore(false); setPick(null); }} rest={more === 'rest'} viaKey={page.id === sharedPage ? sharedKey : null} tells={tells} onTell={() => {
          if (guestAsks('details', page)) return true;
          // On a wide screen what is told of a work is the screen beside it: Details goes back to that.
          if (!side || !showing || framed) return false;
          setMore(false);
          // A work opened by its link has no seat to go back to until it is given one.
          if (focus) setFocused((f) => f && { ...f, view: 'seat', hand: undefined }); else setViewing(true);
          return true;
        }}
      onKey={(key) => { const id = page.id; setMine((a) => a.map((x) => (x.id === id ? { ...x, key: key ?? undefined } : x))); }}
      onFavorite={() => mark('favorite', !has('favorite'))} onReport={report}
      written={!onGrid && on !== 'mine' && (asWritten() || page.tongue || turnedHere(page.id)) ? { on: asWritten(), onTap: () => { setMore(false); turnTongue(page); } } : undefined}
      living={living.items && page.id.startsWith('pg_') ? { on: living.has(page.id), onTap: () => { setMore(false); keepIn(page, !living.has(page.id)); } } : undefined}
      onHide={on === 'mine' && tab === 'mine' && !(shows && inLounge) ? () => { const id = page.id; setMore(false); setMine((a) => a.filter((x) => x.id !== id)); void api.hidePage(id, true);
        notify({ title: 'Hidden from Mine', line: 'Tap to undo', ms: 10_000, onTap: () => void api.hidePage(id, false).then(() => setFresh((f) => f + 1)) }); } : undefined}
      onShown={() => { setMore(false); setFresh((f) => f + 1); notify({ title: 'Back in Mine' }); }}
      onToMine={(tab === 'lounge' || shows) && inLounge && page.id.startsWith('pg_') ? (hidden) => takeAway(page, 'mine', hidden) : undefined}
      onDelete={page.id.startsWith('pg_') ? () => takeAway(page, 'trash') : undefined} />}
    {profile && me && <Profile me={me} hermes={hermes} onHermesOff={async (name) => { await api.hermesOff(name); setHermes(await api.hermes()); }} start={profile === 'hermes' ? 'hermes' : undefined}
      link={linking} onSeated={async () => { setLinking(null); setHermes(await api.hermes()); }}
      turning={pageTurn} onTurning={pickTurn} ko={ko}
      onBack={() => setProfile(false)}
      onYours={() => { setProfile(false); const own = lounge.find((x) => mine.some((m) => m.id === x.id && !m.kept)) ?? mine.find((m) => !m.kept && !m.journal); if (own) { fromSet.current = own.id; setMaker(own.id); } else setTab('mine'); }}
      sample={covers.find((c) => c.cover)?.cover ?? featured?.cover} onMineChanged={() => void mineTiffins().then(setCovers)}
      onJournal={(id) => { setProfile(false); wanted.current = shelfless.current = id; setLoaded(false); setFresh((f) => f + 1); }}
      onChanged={async () => { await who.anew(); }}
      onLogout={() => { setProfile(false); void api.out().then(() => { forgetDrafts(); forgetPlayed(); void forgetGiven(); setMe(without); void who.anew(); notify({ title: 'Signed out' }); }, () => notify({ title: 'That did not go through' })); }}
      onDelete={() => { setProfile(false); void api.wipe().then(async (r) => { if (r.error) { notify({ title: 'A page of yours is under review' }); return; } forgetKept(); forgetDrafts(); forgetPlayed(); void forgetGiven(); setMe(without); void who.anew(); notify({ title: 'Your data is deleted' }); }, () => notify({ title: 'That did not go through' })); }}
      onTest={() => { setProfile(false); setTurns([{ step: 'test' }]); setCurtain('open'); void api.testIn().then(async () => { await who.anew(); setTurns([{ step: 'born' }]); }); }}
      onSay={(title) => notify({ title })} onMay={() => turner.current?.phone.recheck()} />}
    {phone.ask && page && <PhoneAsk key={`${page.id} ${phone.ask}`} of={phone.ask} as={page} onAnswer={(yes) => turner.current?.phone.answer(phone.ask!, yes)} onPass={() => turner.current?.phone.pass(phone.ask!)} onWhere={(title) => notify({ title })} />}
    {pageAsk && !signing && <PageAsk key={pageAsk.at} words={pageAsk.words} label={pageAsk.label} status={pageAskStatus} ai={pageAskTo.to} gone={pageAskTo.gone} others={pageAskTo.others} sending={Boolean(pageAsk.sending)} error={pageAsk.error} onSend={() => void sendPageAsk()} onCancel={() => cancelPageAsk()} onConnect={() => { cancelPageAsk('NO_AI'); connectAi(); }}
      onSignIn={() => { keepPageAsk(pageAsk); if (!reach('ask', askPage ?? undefined)) begin('hello'); }} onTo={(name) => setPageAsk({ ...pageAsk, to_ai: name, refused: undefined, error: null })} />}
    {pinning && page?.id === pinning.id && <PinWay key={pinning.id} title={page.title} color={page.color} cover={page.cover ?? null} from={pinning.from} onClose={() => setPinning(null)} />}
    {sharing && <ShareSheet key={`share ${sharing.id}`} page={sharing} maker={mine.some((p) => p.id === sharing.id && !p.kept) && asMe ? asMe : undefined} shut={shutOf(sharing)} url={urlOf(sharing)} onHome={pins() ? () => putHome(sharing) : undefined} onWent={(how) => wentOut(sharing, how)} onFail={(line) => notify({ title: 'Link not copied', line, color: sharing.color })} onClose={() => setSharing(null)} />}
    {/* In Focus too (P1-3, P1-19, audit 12-21): Share's "Link copied" and Delete's undo said nothing there. */}
    {good && goodUp && <GoodNews news={good} onShown={() => void api.sawNews(good.at)} onClose={() => { setGoodUp(false); setGood(null); }} onPlay={() => playGrown([good.page], good.page)} onLine={() => void api.lone(good.page).then((r) => { if (r) lineUnder(r.page); })} />}
    <News list={backs} calls={calls} over={focus && !framed} to={theirs?.[0]?.name} onLooked={(works) => setBacks((l) => l.filter((x) => !works.includes(x.work)))} />
    <Notice note={notes[0] ?? null} onDone={() => setNotes((q) => q.slice(1))} />
    <Player onUp={setClip} />
  </div>
  {joining && <Room key="join" title={joins === 'born' ? WORDS.born : 'Make your artifact alive'} made end={<button className="round" type="button" aria-label="Close" onClick={() => setCurtain('closed')}><Close /></button>}>{joining}</Room>}
  {signing && way && me?.asking && !me.person && way.href && <Asking asking={me.asking} href={signing.at || signing.to ? startTo(signing.at ? signing.at.to : signing.to!) : way.href} onMe={setMe} onClose={unsign} />}
  {signing && way && !(me?.asking && !me.person && way.href) && (signing.at
    ? <signing.Page page={signing.at.page} act={signing.at.act} way={way.href ? { ...way, href: startTo(signing.at.to) } : way} onClose={unsign} onTest={() => { const to = signing.at.to ?? '/'; void api.testIn(to).then(() => location.assign(to)); }} />
    : <signing.Page way={way.href && signing.to ? { ...way, href: startTo(signing.to) } : way} first={signing.first} onReady={() => { settle.current(); lift.current?.now(); }} onClose={unsign} onTest={() => { const { to } = signing; if (to) { void api.testIn(to).then(() => location.assign(to)); return; } setSigning(null); setCurtain('open'); answer(way); }} />)}</PutUp.Provider>;}
