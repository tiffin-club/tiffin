import { axisOf } from './swipe.js';
import { afterTab, cubeAngle, cubeMs, cubeTransform, faceTransform, framesOn, leanAngle, slotOf, startTurn, type Slot } from './cube.js';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type JSX } from 'react';
import { usePosture, useViewportHeal } from './viewport.js';
import { across, inTalk, keyDoes, stageOf, writing } from './posture.js';
import { isLight, isSolid, paintTop, tintsTop } from './top.js';
import { leanIn } from './peek.js';
import { doingOf, hasGoneQuiet, holdWorking, opensOnArrival } from './hermes.js';
import { backFromPlan, talkFor, usesNext, WORDS, type Uses } from './who.js';
import { shareLink } from './share.js';
import { plain } from './markdown.js';
import { FRONT_MS, SPLASH_MS, splash } from './splash.js';
import { failedOf, htmlTooBig } from './makeWords.js';
import { pressedOf } from './turn.js';
import { backOf, hermesSilent, joined, limited, lineThread, threadOf, noModel, offered, paragraphs, restored, scopeAt, scopeMay, startOver, talksKorean, WIN } from './talked.js';
import { api, type HermesView, feed, type Attachment, type Lead, type Marks, type Me, type TiffinView, type PageInfo, type Rail as Rails, type MakeAsk, type RunView, type Said } from './api.js';
import { More } from './More.js';
import { Locked } from './Locked.js';
import { bringable, bringBack, bringing, forkAskNow, forkAsked, forkRefused, forkable, googleStart } from './fork.js';
import { Profile, type Opens } from './Profile.js';
import { Agree, TOPICS, Topics } from './Join.js';
import { bornSaid } from './onboard.js';
import { greetingOf } from './hello.js';
import { firstDue } from './first.js';
import { First } from './First.js';
import { Wheels } from './Wheels.js';
import { Tones } from './Tones.js';
import { currentLook } from './look.js';
import { CONNECTED } from './Connect.js';
import { Linkup } from './Linkup.js';
import { Agents } from './Agents.js';
import { HermesMark } from './HermesMark.js';
import { lit } from './lit.js';
import { Curtain, linesOf, type Choice, type CurtainState, type Making, type Step, type Turn } from './Curtain.js';
import { cardEndedOf, cardShownOf } from './doing.js';
import { Header, type Tab } from './Header.js';
import { atHome, logoGoes } from './logo.js';
import { Notice, type Note } from './Notice.js';
import { Pages, type Turner } from './Pages.js';
import { shownTake, takeStep, takesIn, type Chosen } from './takes.js';
import { Gallery, cardBoxOf } from './Gallery.js';
import { Opened, type Stow } from './Opened.js';
import { hasGallery, inPage, type Box } from './stow.js';
import type { Rail as Lane } from './across.js';
import { Player } from './Player.js';
import { TURNING_KEY, keptTurning, turningOf, type Turning } from './turning.js';
import { Close } from './icons.js';
import { backCloses } from './opener.js';
import { Comments } from './Comments.js';
import { Info, Rail, Tiffins } from './Rail.js';
import { autoOnce } from './once.js';
import { crossTo, moveOf, shownOf, tiffinBeside, tiffinsOf, withPage, type Floor, type Move } from './reach.js';
import { addressOf, lastAsk, linkOf, madeCard, staysOn } from './stand.js';
import { arrive, namesPage, type Closed } from './arrive.js';
import { Shut, type Way } from './Shut.js';

/** How long the app waits with no hand on it before its marks step back (spec 12-16 ④). */
export const CALM_AFTER = 2500;
/** How long a page plays on stage before it is one view (the server's src/page/views.ts VIEWED_AFTER). */
export const VIEWED_AFTER = 2000;

/** A page shared as /?p={id} opens on that page. Back from Google, the address says how it went; it is read once. */
const query = new URLSearchParams(location.search);
const sharedPage = query.get('p');
/** A Lounge page to make theirs, asked for before signing in (fork.ts bringing): done once they land signed in. */
const broughtIn = bringing(location.search);
/** The key a shared link carries (src/page/link.ts): a page in someone's Mine plays only by it. */
const sharedKey = /^[0-9a-z]{1,12}\.[A-Za-z0-9_-]{43}$/.test(query.get('k') ?? '') ? query.get('k') : null;
/** A link that names a page is asked about at once, before any feed: that page plays first, or the stage says why it does not (arrive.ts). */
const arriving = namesPage(sharedPage) ? arrive(sharedPage, sharedKey) : null;
const arrival = { join: query.get('join') === '1', ok: query.get('auth') === 'ok', error: query.get('auth_error'), young: query.get('age') === 'no', chatgpt: query.get('chatgpt'), google: query.get('google') };
if (arrival.join || arrival.ok || arrival.error || arrival.young || arrival.chatgpt || arrival.google) history.replaceState(null, '', sharedPage ? addressOf(sharedPage, 'page', sharedKey) : '/');
/** A Hermes's QR opened the app (src/hermes/gateway.ts): kept ten minutes, so it survives the sign-in on the way (Campsite #361). */
const LINK = 'hermes-link';
{
  const link = query.get('link');
  if (link && /^lk_[A-Za-z0-9_-]{16,40}$/.test(link)) { sessionStorage.setItem(LINK, JSON.stringify({ link, until: Date.now() + 600_000 })); history.replaceState(null, '', '/'); }
}
/** Set when the plan step sends someone to OpenAI, so the talk goes on when they are back. */
const FROM_PLAN = 'tiffin:from-plan';
const linkHeld = (): string | null => { try { const h = JSON.parse(sessionStorage.getItem(LINK) ?? 'null') as { link: string; until: number } | null; return h && h.until > Date.now() ? h.link : null; } catch { return null; } };

/** Back from Google Workspace: what the person is told, once. */
const GOOGLE: Record<string, { title: string; line?: string }> = {
  ok: { title: 'Google connected' },
  REFUSED: { title: 'Google refused tiffin', line: 'Its AI-agent access is not on yet' },
  DENIED: { title: 'Google was not connected' },
  NO_SCOPE: { title: 'Nothing was allowed', line: 'Tick Calendar, Drive or Gmail' },
  WRONG_ACCOUNT: { title: 'That is another Google account', line: 'Use the one you signed in with' },
};

/** Back from OpenAI: what the person is told, once. */
const CHATGPT: Record<string, { title: string; line?: string }> = {
  first: { title: 'ChatGPT connected', line: 'Your agent now runs on your ChatGPT plan' },
  ok: { title: 'ChatGPT connected' },
  DENIED: { title: 'ChatGPT was not connected' },
  NO_PLAN: { title: 'No ChatGPT plan to share', line: 'Your agent stays on tiffin' },
  OFF: { title: 'ChatGPT can’t be connected here yet' },
};
/** A few names as a sentence says them: a, b and c. */
const firstName = (name: string): string => name.split(/\s+/)[0] || 'there';
const TALKED = 'tiffin.talked', OPENS = 'tiffin.opens', NEXT = 'tiffin.next', SEEN = 'tiffin.runs.seen';


export function App(): JSX.Element {
  // Every page of the tab, and the tiffin picked on Mine's rail. A tiffin is its pages, 1, 2, 3 …: Mine shows one at a time
  // (the first until another is picked), and only its pages turn (12-10).
  const [all, setAll] = useState<PageInfo[]>([]);
  const [channel, setChannel] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  // Settings kept on this device (Profile.tsx): where the app opens, and whether a page that ended goes on to the next.
  const [opensOn, setOpensOn] = useState<Opens>(() => (localStorage.getItem(OPENS) === 'lounge' ? 'lounge' : 'mine'));
  const [autoNext, setAutoNext] = useState(() => localStorage.getItem(NEXT) === '1');
  // How a tiffin's pages turn up and down (turning.ts): what this device kept, the push by default.
  const [pageTurn, setPageTurn] = useState<Turning>(() => turningOf(localStorage.getItem(TURNING_KEY)));
  const [tab, setTabNow] = useState<Tab>(opensOn);
  // The cube's other face keeps its own pages, where they stood, while this one is on the front (cube.ts).
  // Mine's page and the gallery to its left (stow.ts): Mine opens on its page full screen. `from` is the card the page came out of, or none where it was just there.
  type Opening = { from: Box | null };
  type View = { all: PageInfo[]; at: number; channel: string | null; reading: Opening | null };
  const [held, setHeld] = useState<Partial<Record<Slot, View>>>({});
  const [reading, setReading] = useState<Opening | null>({ from: null });
  /** How many times a key has asked the opened page to fold back into its card. */
  const [leave, setLeave] = useState(0);
  /** Whether the page asked for by name is opened (a shared or a made page) or its tiffin's gallery is shown (a tiffin picked in the profile). */
  const toPage = useRef(true);
  /** The other tab was asked for the page a reload names, once. */
  const other = useRef(false);
  /** A page of theirs the address named that no feed brought: it joins Mine in its own tiffin (api.lone). */
  const lone = useRef<PageInfo | null>(null);
  /** Someone else's page the address named (a link they were sent): it is seen in the Lounge, never put in the opener's Mine. */
  const guest = useRef<PageInfo | null>(null);
  /** The page on stage, for a list asked for again. */
  const stageId = useRef<string | undefined>(undefined);
  /** The tab the app is hopping to, for the page the address names. */
  const hop = useRef<Tab | null>(null);
  /** The page the address names, until it is found. */
  const sharedLeft = useRef<string | null>(sharedPage);
  // A sweep that ends on the other tab turns the cube as far as it has gone: p of the quarter, toward step. `ms` is how long the next settling takes.
  const [lean, setLean] = useState<{ step: 1 | -1; p: number } | null>(null);
  const [cubeTime, setCubeTime] = useState(450);
  // The tab the cube is turned to, and whether it lies flat at rest or is turning (cube.ts cubeTransform).
  const [drawn, setDrawn] = useState(tab);
  const [rest, setRest] = useState(true);
  const [turning, setTurning] = useState(false);
  // A new tab: the 3D comes back at the old angle (the same sight), then on the next frame the cube turns.
  useEffect(() => {
    const next = afterTab({ tab, drawn, turning, leaning: Boolean(lean) });
    if (next !== 'turn') { setDrawn(tab); if (next === 'flat') setRest(true); return; }
    setRest(false);
    return startTurn(() => { setTurning(true); setDrawn(tab); }, { request: (f) => requestAnimationFrame(f), cancel: (id) => cancelAnimationFrame(id) });
  }, [tab]);
  // Turned and let go: it lies flat again once the turn is done.
  useEffect(() => {
    if (!turning || lean) return;
    const t = setTimeout(() => { setTurning(false); setRest(true); }, cubeTime + 40);
    return () => clearTimeout(t);
  }, [turning, lean, drawn, cubeTime]);
  const leanP = useRef(0);
  const live = useRef({ tab, all, at, channel, held, reading }); live.current = { tab, all, at, channel, held, reading };
  const setTab = useCallback((t: Tab, v?: number) => {
    const was = live.current, from = slotOf(was.tab), to = slotOf(t);
    setCubeTime(cubeMs(from === to ? 0 : 1 - leanP.current, v, innerWidth));
    leanP.current = 0; setLean(null);
    if (from !== to) {
      const h = was.held[to];
      setHeld((x) => ({ ...x, [from]: { all: was.all, at: was.at, channel: was.channel, reading: was.reading }, [to]: undefined }));
      setAll(h?.all ?? []); setAt(h?.at ?? 0); setChannel(h?.channel ?? null); stood.current = h?.at ?? null; setReading(h ? (h.reading ? { from: null } : null) : to === 'mine' ? { from: null } : null);
    }
    setTabNow(t);
  }, []);
  const shown = tab === 'mine' ? shownOf(tiffinsOf(all), channel) : null;
  /** The talk was opened on a new tiffin (newTiffin): no tiffin is picked over it until another is picked, or the tab turns. */
  const [blank, setBlank] = useState(false);
  useEffect(() => setBlank(false), [shown, tab]);
  /** Which take of each subject is shown (takes.ts): its own page, id and likes, everywhere the page on stage is used. */
  const [chosen, setChosen] = useState<Chosen>(new Map());
  const pages = useMemo(() => (shown ? all.filter((p) => p.tiffin === shown) : all).map((p) => shownTake(p, chosen.get(p.id) ?? 0)), [all, shown, chosen]);
  /** Steps the take of the page on stage, if there is one that way. */
  const stepTake = (pg: PageInfo | undefined, st: 1 | -1): boolean => {
    const to = takeStep(pg, pg?.take ?? 0, st);
    if (to === null || !pg) return false;
    setChosen((c) => new Map(c).set(pg.subject ?? pg.id, to));
    return true;
  };
  /** Where Mine stands (reach.ts): on its page full screen, or on its gallery; the house page alone has no gallery. Left and Escape fold a page into the gallery. */
  const floor: Floor | null = tab === 'mine' && hasGallery(pages) ? (reading ? 'page' : 'gallery') : null;
  const onPage = floor === 'page';
  /** Along the line (reach.ts): across to the other tab, into the gallery (the page folds into its card), or out to the page (it comes out of its card). */
  const go = (to: NonNullable<Move>, vel?: number): void => {
    if ('tab' in to) setTab(to.tab, vel);
    else if (to.floor === 'gallery') setLeave((n) => n + 1);
    else { const face = document.querySelector('.face[data-on]'), pg = pages[at]; setReading({ from: face && pg ? cardBoxOf(face, pg.id) : null }); }
  };
  // Open, and on which page: 'hermes' is Profile → Hermes, where a Hermes is connected (never in the talk).
  const [profile, setProfile] = useState<boolean | 'hermes'>(false);
  // A tiffin asked for by name (Profile ▸ Tiffins): its cover is where the feed opens once it has loaded.
  const opening = useRef<string | null>(null);
  const gave = useRef<Attachment[]>([]);
  const [curtain, setCurtain] = useState<CurtainState>('closed');
  useViewportHeal();
  const panel = usePosture();
  // The browser's bar follows body's colour (top.ts): repainted when html's --tone, a curtain, the player or the profile changes it.
  useEffect(() => {
    const paint = (): void => paintTop(document, (b) => getComputedStyle(b).backgroundColor);
    const o = new MutationObserver(paint);
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    o.observe(document.body, { attributes: true, attributeFilter: ['data-curtain', 'data-player-open', 'data-profile'] });
    paint();
    return () => o.disconnect();
  }, []);
  // What is under the status bar takes the colour of what is on top there (styles.css, .status-strip).
  useEffect(() => { document.body.toggleAttribute('data-curtain', tintsTop(curtain)); }, [curtain]);
  useEffect(() => { document.body.toggleAttribute('data-profile', Boolean(profile)); }, [profile]);
  // The page playing says its colour at the top (bridge, tone): the band under the status bar takes it, so iOS's blur
  // of that band shows as nothing over the header (Campsite tone.ts, owner 12-01 and 12-09).
  const tone = useCallback((c: string) => {
    if (!isSolid(c)) return;
    document.documentElement.style.setProperty('--tone', c);
    document.documentElement.toggleAttribute('data-light-page', isLight(c));
  }, []);
  const [bottom, setBottom] = useState(0);
  const [turns, setTurns] = useState<Turn[]>([{ step: 'hello' }]);
  // The talk's language: the person's last words, or the phone's before they said any (talked.ts).
  const ko = talksKorean(turns.findLast((x) => x.answer)?.answer ?? '', navigator.language);
  const [me, setMe] = useState<Me | null>(null);
  /** A page whose Save was tapped signed out (a Lounge page, or one opened by its link): the sign-in goes back to it (fork.ts googleStart). */
  const [bring, setBring] = useState<string | null>(null);
  /** Mine was turned to by the person's own tap (signed out it shows Locked.tsx); the app opening on Mine plays the house page as before. */
  const [askedMine, setAskedMine] = useState(false);
  // Signed in, the turn kept on the account is the one shown, on this device too (turning.ts keptTurning).
  useEffect(() => {
    // The house's default (/admin) is shown where neither the account nor this device chose one, and never kept as a choice.
    const t = keptTurning(me?.person?.turn, localStorage.getItem(TURNING_KEY), me?.houseTurn);
    if (me?.person?.turn || localStorage.getItem(TURNING_KEY)) localStorage.setItem(TURNING_KEY, t);
    setPageTurn(t);
  }, [me?.person?.turn, me?.houseTurn]);
  /** A turn picked in the settings: it plays at once, kept on this device, and on the account when signed in. */
  const pickTurn = (t: Turning): void => {
    localStorage.setItem(TURNING_KEY, t); setPageTurn(t);
    if (me?.person) void api.turn(t).then(() => setMe((m) => (m?.person ? { ...m, person: { ...m.person, turn: t } } : m)), () => undefined);
  };
  /** Never talked on this device before this visit: the open curtain shows its hint by its grip (first.ts chromeWords). */
  const [firstVisit] = useState(() => !localStorage.getItem(TALKED));
  /** The newest page made for the person that has not been on stage yet: the mark opens it (logo.ts). */
  const [unseen, setUnseen] = useState<string | null>(null);
  // What the person marked, kept on the server (src/marks/marks.ts); the screen moves first, a refusal puts it back.
  const [marks, setMarks] = useState<Marks>({ like: [], favorite: [], report: [] });
  const [more, setMore] = useState(false);
  // The Lounge's comments: whether the sheet is up, and each page's count as the person has left it (the feed's count is older).
  const [said, setSaid] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Note[]>([]);
  const [flip, setFlip] = useState(0);
  // Focus (docs/INTERACTION_SPEC.md §1): a tap on the page, or the rail's button, and the page takes the whole screen, its header,
  // rail and swipes put away, and every touch on it is its own. `plays` are the pages that said they are played so (the bridge's 'play').
  const [focus, setFocus] = useState(false);
  const [plays, setPlays] = useState<ReadonlySet<string>>(() => new Set());
  // The pages that have a back, and whether each shows it (the bridge's 'face'): only they are offered Turn over.
  const [faces, setFaces] = useState<ReadonlyMap<string, boolean>>(() => new Map());
  // Turn over's pressed state, held while a turn is in the air (turn.ts pressedOf, #469).
  const [spun, setSpun] = useState<boolean | null>(null);
  const focusNow = useRef(false); focusNow.current = focus;
  /** Each face's pages, as the foot turns them (Pages `hand`, Rail.tsx Info). */
  const hands = useRef<Record<Slot, { current: Turner | null }>>({ lounge: { current: null }, mine: { current: null } });
  const [started, setStarted] = useState(false);
  const [rail, setRail] = useState<Rails | null>(null);
  // The person's own Hermes (src/hermes/gateway.ts): its seats, and a QR waiting for their yes.
  const [hermes, setHermes] = useState<HermesView | null>(null);
  const [linking, setLinking] = useState<{ link: string; host: string; code: string } | null>(null);

  // The pages of the tab: Lounge is every store's tiffin; Mine is the ones you made. A shared page opens where it is.
  const [fresh, setFresh] = useState(0);
  // A link that names a page: no feed is asked until it is answered, so no other page plays first (owner 12-18).
  // Someone else's opens in the Lounge, the person's own in Mine; one that does not open shuts the stage and says why.
  const [landed, setLanded] = useState(arriving === null);
  const [closed, setClosed] = useState<Closed | null>(null);
  useEffect(() => {
    void arriving?.then((a) => {
      if (a && 'page' in a) {
        (a.own ? lone : guest).current = a.page; opening.current = a.page.id;
        const t: Tab = a.own ? 'mine' : 'lounge';
        setTabNow(t); setDrawn(t);
      } else if (a) { setClosed(a.closed); sharedLeft.current = null; }
      setLanded(true);
    });
  }, []);
  /** Signed out on a private page's link: one sign-in, then joining or Google sends the person back to that page (src/account/auth.ts `then`). */
  const wayBack = (m: { google: boolean; test: boolean }, id: string): Way | undefined => {
    const then = addressOf(id, 'page');
    if (m.google) return { href: '/auth/google/start?then=' + encodeURIComponent(then) };
    if (m.test) return { onTap: () => { void api.testIn(then).then(async () => { setMe(await api.me()); setTurns([{ step: 'born' }]); setCurtain('open'); }); } };
    return undefined;
  };
  /** Mine signed out (Locked.tsx): Google at once, or the test sign-in where it is on; back on Mine either way. */
  const signInWay = (m: { google: boolean; test: boolean }): Way | undefined =>
    m.google ? { href: googleStart(null) } : m.test ? { onTap: () => { void api.testIn().then(async () => { setMe(await api.me()); setTurns([{ step: 'born' }]); setCurtain('open'); }); } } : undefined;
  /** Out of a shut stage: the address names no page any more. */
  const unshut = (): void => { setClosed(null); history.replaceState(null, '', '/'); };
  const opened = useRef(false);
  /** Where the page stood on the face a turn brings back, so reloading its feed does not send it to the cover. */
  const stood = useRef<number | null>(null);
  // A page to land on once the feed has it: one just made, asked for from its notice.
  // Only the feed asked last is put on stage (stand.ts lastAsk, #633).
  const feeds = useRef(lastAsk());
  useEffect(() => {
    if (!landed) return;
    const latest = feeds.current.ask();
    feed(tab).then((got) => {
      if (!latest()) return;
      const ps = tab === 'mine' && lone.current ? withPage(got, lone.current) : tab === 'lounge' && guest.current ? withPage(got, guest.current) : got;
      // An answer for the tab the app is leaving for a page of the other one is not for the stage: the tab it hops to asks again.
      if (hop.current && hop.current !== tab) return;
      hop.current = null;
      setAll(ps);
      // A page named by the address stays asked for until it is found: the pages are asked for again as soon as who is signed in is known,
      // and that second answer must not send the person back to the first page (QA 12-12: a reload lost the page on stage).
      const want = opening.current ?? sharedLeft.current;
      // A page asked for opens in its own tiffin; a tiffin that has no page left lets go of the rail.
      const target = want ? ps.find((p) => p.id === want)?.tiffin : undefined;
      const keep = target ?? (channel && ps.some((p) => p.tiffin === channel) ? channel : null);
      setChannel(keep);
      const on = tab === 'mine' ? shownOf(tiffinsOf(ps), keep) : null;
      const shown = on ? ps.filter((p) => p.tiffin === on) : ps;
      let i = want ? shown.findIndex((p) => p.id === want) : -1;
      if (want && i >= 0 && want === sharedLeft.current) sharedLeft.current = null;
      // Asked again with no page named: the page on stage stays on stage if the new list still has it.
      const stays = staysOn(shown.map((p) => p.id), want, stageId.current, stood.current);
      if (stays >= 0) i = stays;
      // A page asked for by name plays full screen; a tiffin asked for in the profile shows its gallery (stow.ts).
      if (want && tab === 'mine') setReading(toPage.current || i < 0 || !hasGallery(shown) ? { from: null } : null);
      // A page of the other tab (a reload on a page of Mine while the app opens on the Lounge): the tab that holds it is opened.
      // Asked once; what the first answers leave undecided stays wanted (`sharedLeft`) until that answer is in.
      if (want && i < 0 && want === sharedLeft.current && !other.current) {
        other.current = true;
        const o: Tab = tab === 'mine' ? 'lounge' : 'mine';
        void feed(o).then(async (os) => {
          // No longer wanted (a page brought in after sign-in opened in its place): this answer moves nothing.
          if (sharedLeft.current !== want) return;
          if (os.some((p) => p.id === want)) { hop.current = o; opening.current = want; setTab(o); setFresh((f) => f + 1); return; }
          // In neither feed: a page of theirs older than Mine brings opens in its own tiffin; someone else's, shared by its link, in the Lounge.
          const found = await api.lone(want, want === sharedPage ? sharedKey : null);
          if (!found) { sharedLeft.current = null; notify({ title: 'That page is gone' }); return; }
          opening.current = want;
          if (found.own) { lone.current = found.page; if (tab !== 'mine') { hop.current = 'mine'; setTab('mine'); } }
          else { guest.current = found.page; if (tab !== 'lounge') { hop.current = 'lounge'; setTab('lounge'); } }
          setFresh((f) => f + 1);
        }, () => { sharedLeft.current = null; });
      }
      toPage.current = true;
      opened.current = true; opening.current = null;
      const back = stood.current; stood.current = null;
      setAt(i > 0 ? i : Math.min(back ?? 0, Math.max(0, shown.length - 1)));
    }, () => notify({ title: 'Pages did not load', line: 'Pull down to try again' }));
  }, [tab, fresh, me?.person?.email, landed]);

  // The face turned away is loaded too, so the turn shows its pages.
  useEffect(() => {
    if (!landed) return;
    const o: Slot = slotOf(live.current.tab) === 'lounge' ? 'mine' : 'lounge';
    feed(o).then((ps) => { if (slotOf(live.current.tab) !== o) setHeld((h) => ({ ...h, [o]: { all: ps, at: 0, channel: null, reading: o === 'mine' ? { from: null } : null } })); }, () => undefined);
  }, [me?.person?.email, landed]);

  const notify = useCallback((n: Omit<Note, 'id'>) => setNotes((q) => [...q, { ...n, id: Date.now() + Math.random() }]), []);

  // Where the talk goes forward: the answer shown (if any), then the next step.
  const advance = (answer: string | undefined, go: string): void => setTurns((t) => [...t.map((x, i) => (i === t.length - 1 ? { ...x, answer } : x)), { step: go }]);
  const begin = (step: string, open = true): void => { setTurns((t) => startOver(t, { step })); if (open) setCurtain('open'); };
  /** A new tiffin (the rail's +): an agent makes it, so the curtain opens on the agents to connect. */
  const newTiffin = (): void => { setBlank(true); begin('home'); };
  useEffect(() => { if (curtain === 'closed') setBlank(false); }, [curtain]);
  // Signed out (or never in), the talk does not stay on a step for a person: it goes back to the start, where Google is.
  useEffect(() => {
    if (!me) return;
    const at = turns[turns.length - 1]?.step ?? 'hello';
    if (talkFor(at, Boolean(me.person)) !== at) setTurns([{ step: 'hello' }]);
  }, [me?.person, turns]);

  /*
   * The curtain is the connection screen (owner 2026-12-19, PRODUCT.md "No agent of our own"): signed in, it is every agent the
   * person can connect, each with whether it is (Agents.tsx). Before that it holds only what an account needs: Google (or the
   * test sign-in), the birth date (theirs to skip), the agreement, and in the dark look its tone. Each answer is a tap or a
   * roll, never a form to fill; every step has the way back at the curtain's top left.
   */
  const steps = useMemo<Record<string, Step>>(() => {
    const signIn: Choice[] = me?.google ? [{ label: 'Continue with Google', kind: 'solid', icon: 'google', href: googleStart(bring, bring === sharedPage ? sharedKey : null) }]
      : me?.test ? [{ label: 'Continue as a test person', kind: 'solid', go: 'test' }] : [];
    return {
      hello: { lines: [], choices: signIn, body: <Agents /> },
      test: { lines: ['One moment.'] },
      born: {
        lines: [WORDS.born],
        body: <Wheels onDone={async (b) => { const r = await api.age(b); setMe(await api.me()); advance(bornSaid(b), r.ok ? 'agree' : 'young'); }} onSkip={() => advance('Skip', 'agree')} />,
      },
      young: { lines: ['Accounts open at a later age where you are.', 'The pages are still yours to watch.'], choices: [{ label: 'Keep watching', kind: 'quiet', fold: true }] },
      agree: {
        lines: [],
        body: <Agree onAgree={async () => { const r = await api.join(false); if (!r.ok) { begin('hello'); return; } if (r.then) { location.assign(r.then); return; } setMe(await api.me()); advance('Agreed', currentLook() === 'dark' ? 'tone' : 'home'); }} />,
      },
      // Its tone, chosen right after the yes: the curtain the person stands in changes as they tap. The light look has none to choose.
      tone: { lines: ['Which tone for your tiffin?'], body: <Tones />, choices: [{ label: 'Keep this', kind: 'solid', go: 'home' }] },
      home: { lines: [], body: <Agents /> },
    };
  }, [me, bring]);
  // What the agent runs on is asked once someone is signed in.
  useEffect(() => { if (me?.person) void api.rail().then(setRail); else setRail(null); }, [me?.person?.email]);
  useEffect(() => { if (me?.person) void api.hermes().then(setHermes); else setHermes(null); }, [me?.person?.email, curtain]);
  // A QR waiting for a yes is asked first, once someone is signed in.
  useEffect(() => {
    const link = linkHeld();
    if (!me?.person || !link) return;
    sessionStorage.removeItem(LINK);
    void api.hermesLink(link).then((r) => { if (r) { setLinking({ link, ...r }); setProfile('hermes'); } else notify({ title: 'That QR has expired' }); });
  }, [me?.person?.email]);
  useEffect(() => { if (me?.person) void api.marks().then(setMarks, () => undefined); else setMarks({ like: [], favorite: [], report: [] }); }, [me?.person?.email]);

  useEffect(() => {
    void api.me().then((m) => {
      setMe(m);
      if (arrival.young || m.age === 'no' && m.joining === null && arrival.join) { begin('young'); return; }
      if ((arrival.join || m.joining) && !m.person) { begin(m.age === 'ok' ? 'agree' : 'born'); return; }
      if (arrival.error) { notify({ title: 'Google sign-in did not finish' }); begin('hello', false); return; }
      sessionStorage.removeItem(FROM_PLAN);
      if (m.person) begin('home', false);
      if (arrival.ok && m.person) notify({ title: 'Signed in', line: m.person.email });
      if (arrival.chatgpt && m.person) notify(CHATGPT[arrival.chatgpt] ?? { title: 'ChatGPT did not connect' });
      if (arrival.google && m.person) { notify(GOOGLE[arrival.google] ?? { title: 'Google did not connect' }); begin('home'); }
    }).catch(() => undefined);
  }, []);

  // The mark leaves once the first page is in, or 2.5 s after the shell is drawn (splash.ts, #487); then the agent leans in, once, with its first words.
  const lift = useRef<ReturnType<typeof splash> | null>(null);
  // A link to a page came with that page's front where the mark is (src/page/share.ts): it holds until the page is in.
  const fronted = (): boolean => { const o = document.getElementById('opening'); return Boolean(o && getComputedStyle(o).display !== 'none' && document.documentElement.dataset.arrive === 'page'); };
  useEffect(() => {
    lift.current = splash(() => {
      setStarted(true);
      const mark = document.getElementById('opening');
      mark?.classList.add('gone');
      // Gone from the page, not left over the top edge as an opaque full-screen box at opacity 0.
      window.setTimeout(() => mark?.remove(), 400);
    }, fronted() ? FRONT_MS : SPLASH_MS);
    return () => lift.current?.cancel();
  }, []);
  const first = useCallback(() => lift.current?.now(), []);
  // A shut stage has no page to wait for: the mark leaves as soon as it says why.
  useEffect(() => { if (closed) lift.current?.now(); }, [closed]);
  const open = curtain === 'open';
  useEffect(() => { if (open) localStorage.setItem(TALKED, '1'); }, [open]);
  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      // In focus the keys are the page's, and Escape only leads out of it (the focus listener below): the page's Escape, handed up
      // and sent again on window, reaches this listener too, which would fold the page into the gallery as focus ends.
      if (focusNow.current) return;
      if (onPage && curtain === 'closed' && !writing(e.target) && !inTalk(e.target) && !(e.ctrlKey || e.metaKey || e.altKey) && inPage({ key: e.key }) === 'stow') { e.preventDefault(); setLeave((n) => n + 1); return; }
      const did = keyDoes({ key: e.key, mod: e.ctrlKey || e.metaKey || e.altKey, across: across(e), ground: floor === 'gallery', editing: writing(e.target), talk: inTalk(e.target), line: tab === 'lounge' || tab === 'mine' }, curtain, panel, matchMedia('(hover: hover) and (pointer: fine)').matches);
      if (did === 'fold') setCurtain('closed');
      else if (did === 'open') { e.preventDefault(); setCurtain('open'); }
      else if (did === 'type') document.querySelector<HTMLInputElement>('.curtain .compose input[type="text"]')?.focus();
      else if (did === 'previous' || did === 'next') {
        const to = moveOf(tab, floor, did === 'next' ? 1 : -1);
        if (to) { e.preventDefault(); go(to); }
      }
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [curtain, panel, tab, all, shown, floor, at]);

  /** A tap on the curtain: an address to open, the test sign-in, or a step to go to. */
  const answer = (c: Choice | string): void => {
    if (typeof c === 'string') return;
    if (c.copy) { void navigator.clipboard?.writeText(c.copy).then(() => notify({ title: 'Copied' }), () => undefined); return; }
    if (c.href) { location.href = c.href; return; }
    if (c.go === 'test') { advance(c.label, 'test'); void api.testIn(bring ? bringBack(bring, bring === sharedPage ? sharedKey : null) : undefined).then(async () => { setMe(await api.me()); setTurns((t) => [...t.slice(0, -1), { step: 'born' }]); }); return; }
    if (c.go) advance(c.label, c.go);
    else setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, answer: c.label } : x)));
    if (c.fold) setCurtain('closed');
  };
  const openPage = useCallback((id: string) => { opening.current = id; setTab('mine'); setFresh((f) => f + 1); setCurtain('closed'); }, []);
  const back = (): void => {
    if (backOf(turns) === 'fold') { setCurtain('closed'); return; }
    setTurns((t) => t.slice(0, -1).map((x, i, a) => (i === a.length - 1 ? { step: x.step, ...(x.lines ? { lines: x.lines } : {}), ...(x.making ? { making: x.making } : {}) } : x)));
  };
  // Folding after the talk ended starts it over next time it opens.
  useEffect(() => {
    const now = turns[turns.length - 1]?.step ?? '';
    if (curtain === 'closed' && (steps[now]?.foldAfter || now === 'young')) setTurns((t) => startOver(t, { step: me?.person ? 'home' : 'hello' }));
  }, [curtain]);

  const page = pages[at];
  stageId.current = page?.id;
  // The address says which page is on stage (/?p=…), so a reload opens it again. In Mine's gallery, with the page folded back, there is none.
  useEffect(() => {
    if (!opened.current || closed) return;
    const want = addressOf(page?.id, floor, page?.id === sharedPage ? sharedKey : null);
    if (location.pathname + location.search !== want) history.replaceState(null, '', want);
  }, [page?.id, floor, tab, closed]);
  // A page on stage two seconds is one view (src/page/views.ts, D6); the server counts it once a person a day, never its owner's.
  useEffect(() => {
    if (!page?.id.startsWith('pg_') || floor === 'gallery') return;
    const id = page.id, key = page.key ?? (id === sharedPage ? sharedKey : null);
    const t = setTimeout(() => { if (!document.hidden) void api.view(id, key); }, VIEWED_AFTER);
    return () => clearTimeout(t);
  }, [page?.id, floor]);
  // An upload opens in Focus (D3, CONTENT_BOUNDARY.md): the page its link names comes on stage once with the whole screen,
  // its own controls clear of the app's. Another page or tab on stage, or anything laid over it (the talk, a sheet, the profile), ends focus.
  const linkedIn = useRef(Boolean(sharedPage && sharedKey));
  useEffect(() => { const first = linkedIn.current && page?.id === sharedPage; if (first) linkedIn.current = false; setFocus(first); }, [page?.id, tab]);
  useEffect(() => { if (curtain !== 'closed' || more || said || profile) setFocus(false); }, [curtain, more, said, profile]);
  // Escape (the page's own, which the bridge hands up, or the keyboard's) and the system's back lead out of it.
  useEffect(() => {
    if (!focus) return;
    const esc = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setFocus(false); } };
    addEventListener('keydown', esc, true);
    const undo = backCloses(() => setFocus(false));
    return () => { removeEventListener('keydown', esc, true); undo(); };
  }, [focus]);
  // The app's marks step back (spec 12-16 ④, styles.css `.app[data-calm]`): after CALM_AFTER with no hand on the app (a touch on the page never
  // hides them: State A, docs/INTERACTION_SPEC.md §1) (counted from when the opening mark lifts), the header, the rail (all but Focus), the tiffins and the page's name go, and the foot's
  // arrows and dots and Focus stay. Any touch on the app itself (the foot, the header's band) brings them back at once.
  // The wait is a ref, not state: a key that wakes the app must not draw it again mid-key, or a sheet's own Escape listener is
  // swapped out under that key and never hears it (More, Comments).
  const [calm, setCalm] = useState(false);
  const quiet = started && curtain === 'closed' && !more && !said && !profile && !focus && floor !== 'gallery';
  const idle = useRef(0), quietNow = useRef(quiet);
  quietNow.current = quiet;
  const settle = useCallback(() => { clearTimeout(idle.current); if (quietNow.current) idle.current = window.setTimeout(() => setCalm(true), CALM_AFTER); }, []);
  useEffect(() => { if (!quiet) setCalm(false); }, [quiet]);
  useEffect(() => { if (!calm) settle(); return () => clearTimeout(idle.current); }, [quiet, calm, tab, settle]);
  // The friend speaks first (CLAUDE.md): when the agent leans in or answers, its marks come back so its dot is seen, then step back again.
  useEffect(() => {
    const wake = (): void => { setCalm(false); settle(); };
    // On a computer the hand is a mouse, seldom pressed: moving it brings them back, over the app or over the page (whose bridge says 'stir').
    const stir = (e: PointerEvent): void => { if (e.pointerType === 'mouse') wake(); };
    const heard = (e: MessageEvent): void => { if (e.data?.tiffin === 'stir') wake(); };
    addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true); addEventListener('pointermove', stir, true); addEventListener('message', heard);
    return () => { removeEventListener('pointerdown', wake, true); removeEventListener('keydown', wake, true); removeEventListener('pointermove', stir, true); removeEventListener('message', heard); };
  }, [settle]);
  // A face turned to the front gives the band its page's colour (the one turned away does not speak, Pages.tsx).
  useEffect(() => { if (page?.color) tone(page.color); }, [slotOf(tab)]);
  // Mine's gallery is the floor, on the app's own ground and not a page's colour: the band and the header follow it (styles.css, data-floor).
  // It is the floor in view whenever no page covers it, and from the moment an opened page begins to shrink back into its card.
  const [folding, setFolding] = useState(false);
  const onGround = floor === 'gallery' || (floor === 'page' && folding);
  useEffect(() => {
    const r = document.documentElement;
    r.toggleAttribute('data-floor', onGround);
    if (onGround) { r.style.removeProperty('--tone'); r.removeAttribute('data-light-page'); }
    else if (tab === 'mine' && reading !== null && page?.color) tone(page.color);
  }, [onGround]);
  const share = async (): Promise<void> => {
    if (!page) return;
    const url = linkOf(location.origin, page);
    const done = await shareLink(navigator, { title: page.title, url });
    if (done === 'copied') notify({ title: 'Link copied', line: page.title, color: page.color });
    else if (done === 'failed') notify({ title: 'Link not copied', line: url, color: page.color });
  };
  // The person's own page to the Lounge, or back (owner 12-13): the tray turns at once, a refusal turns it back. The Lounge is asked for its pages each time it is opened.
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const send = (p: PageInfo): void => {
    const on = !(sent[p.id] ?? p.lounge === true);
    setSent((s) => ({ ...s, [p.id]: on }));
    void api.loungePage(p.id, on).then((ok) => { if (!ok) setSent((s) => ({ ...s, [p.id]: !on })); });
  };
  // Marking needs an account: someone not signed in is brought to the talk, where signing in is.
  const mark = (kind: keyof Marks, on: boolean): void => {
    if (!page) return;
    if (!me?.person) { setMore(false); begin('hello'); return; }
    const id = page.id, put = (yes: boolean) => setMarks((m) => ({ ...m, [kind]: yes ? [...m[kind].filter((x) => x !== id), id] : m[kind].filter((x) => x !== id) }));
    put(on);
    // Said once it is kept, never before: a refused mark goes back and says nothing (outside review 12-11).
    void api.mark(id, kind, on).then(() => { if (kind === 'report') notify({ title: 'Reported', line: page.title }); }, () => put(!on));
  };
  const has = (kind: keyof Marks): boolean => Boolean(page && marks[kind].includes(page.id));
  // A Lounge tiffin made the person's own (spec 12-11, Lounge Fork): kept 1:1 in Mine, and that page opens there, in its tiffin.
  const fork = (): void => {
    if (!page) return;
    if (!me?.person) { setMore(false); setBring(bringable(page.id) ? page.id : null); begin('hello'); return; }
    const was = page;
    void api.fork(was.id, was.key ?? (was.id === sharedPage ? sharedKey : null)).then((r) => {
      if ('error' in r) { notify({ title: 'Not saved', line: `${was.title} · ${forkRefused(r.error)}`, color: was.color }); return; }
      openPage(r.page);
      // A Lounge page stands in Mine as itself (src/store/fork.ts keepPage): there is no copy to twist, so nothing is asked.
      if (r.page === was.id) return;
      // Asked once its tiffin is on screen (forkAskNow, below), not over whichever tiffin Mine opens on first.
    });
  };

  // Back from signing in on the way to make a Lounge page theirs: it is made theirs now, and opens in Mine.
  const brought = useRef(false);
  useEffect(() => {
    if (!broughtIn || brought.current || !me?.person) return;
    brought.current = true;
    void api.fork(broughtIn, broughtIn === sharedPage ? sharedKey : null).then((r) => { if (!('error' in r)) { sharedLeft.current = null; openPage(r.page); } });
  }, [me?.person?.email]);

  const stage = stageOf(curtain, panel);
  /** A turn past the end of the tiffin on Mine goes on to the tiffin beside (reach.ts crossTo): its first page up, its last down. */
  const beyond = (step: 1 | -1): boolean => {
    const to = crossTo(tiffinsOf(all), (x) => all.filter((p) => p.tiffin === x).length, shown, step);
    if (!to) return false;
    setChannel(to.tiffin); setAt(to.at);
    return true;
  };
  useEffect(() => { if (pages[at]?.id === unseen) setUnseen(null); }, [pages, at, unseen]);
  /** The umbrella is lit: something waits in the talk (lit.ts). */
  /** The mark (logo.ts): the page not seen yet, else the talk that waits, else home, else from home the Lounge. */
  const onMark = (): void => {
    const to = logoGoes({ unseen, waiting: false, home: atHome({ tab, shown, first: tiffinsOf(all)[0] ?? null, at, gallery: floor === 'gallery' }) });
    if (typeof to === 'object') openPage(to.open);
    else if (to === 'talk') setCurtain('open');
    else if (to === 'lounge') setTab('lounge');
    else { if (tab !== 'mine') setTab('mine'); stood.current = 0; setChannel(null); setAt(0); setReading({ from: null }); }
  };
  // The face turned away: its pages are one list for as long as its view holds, so its Pages are not told they changed on every render.
  const offSlot: Slot = slotOf(tab) === 'lounge' ? 'mine' : 'lounge', off = held[offSlot];
  const offShown = useMemo(() => (offSlot === 'mine' && off ? shownOf(tiffinsOf(off.all), off.channel) : null), [off, offSlot]);
  const offPages = useMemo(() => (off ? (offShown ? off.all.filter((p) => p.tiffin === offShown) : off.all) : []), [off, offShown]);
  const pushed = stage === 'pushed' ? `translateY(calc(${bottom}px - var(--safe-top) + 8px))` : 'none';
  return <div className="app" data-focus={focus ? '' : undefined} data-calm={calm && quiet ? '' : undefined}>
    <div className="scene" data-behind={stage === 'pushed' ? '' : undefined} data-beside={stage === 'beside' ? '' : undefined} inert={stage === 'pushed'} style={{ transform: pushed, borderRadius: curtain === 'open' ? 24 : 0, transitionDuration: curtain === 'closed' ? '220ms' : curtain === 'peek' ? '720ms' : '280ms' }}>
      <div className="stage"><div className="cube" style={{ transform: cubeTransform(rest && !lean, lean ? leanAngle(tab, lean.step, lean.p) : cubeAngle(drawn)), transition: lean || !turning ? 'none' : `transform ${cubeTime}ms var(--ease)`, '--cube-ms': `${cubeTime}ms` } as CSSProperties}>
        {(['lounge', 'mine'] as Slot[]).map((sl) => {
          const on = sl === slotOf(tab), v = on ? { all, at, channel, reading } : off;
          const t: Tab = on ? tab : sl, sh = on ? shown : offShown, ps = on ? pages : offPages, pg = ps[v?.at ?? 0];
          const dest = lean && slotOf(tab) !== sl && 'tab' in (moveOf(tab, floor, lean.step) ?? {});
          // Mine's floor is the gallery of the tiffin's pages; a page plays over it only once opened (stow.ts). The house page alone has none.
          const gallery = t === 'mine' && hasGallery(ps), rd = gallery ? v?.reading ?? null : null;
          // A sweep sideways steps the page's takes first; past the first or the last it goes along the line (takes.ts).
          const lane: Lane | undefined = on ? { take: (st) => takeStep(pg, pg?.take ?? 0, st) !== null,
            can: (st) => takeStep(pg, pg?.take ?? 0, st) !== null || moveOf(tab, floor, st) !== null,
            cube: (st) => takeStep(pg, pg?.take ?? 0, st) === null && 'tab' in (moveOf(tab, floor, st) ?? {}),
            lean: (st, p) => { if (p === null) { setCubeTime(cubeMs(leanP.current, undefined, innerWidth)); setTurning(true); } else setRest(false); leanP.current = p ?? 0; setLean(p === null ? null : { step: st, p }); },
            go: (st, vel) => { if (stepTake(pg, st)) return; const to = moveOf(tab, floor, st); if (to) go(to, vel); } } : undefined;
          const page = (stow?: Stow): JSX.Element => <>
            <Pages axis={axisOf(t)} pages={ps} at={v!.at} onAt={on ? setAt : () => undefined} covered={!on || stage === 'pushed' || more || said || Boolean(profile)} onFirst={first} flip={flip} autoNext={autoNext} turning={pageTurn} focus={on && focus}
              onPlay={on ? (id) => setPlays((s) => (s.has(id) ? s : new Set(s).add(id))) : undefined}
              onFace={(id, back) => setFaces((f) => (f.get(id) === back ? f : new Map(f).set(id, back)))}
              onSpin={on ? (going) => setSpun(going ? faces.get(ps[v!.at]?.id ?? '') === true : null) : undefined}
              rail={lane} stow={stow} onTone={on ? tone : undefined} onBeyond={on && t === 'mine' ? beyond : undefined} hand={hands.current[sl]} onIn={on ? () => setFocus(true) : undefined} onOut={() => setFocus(false)} />
            {pg && <Rail page={pg} liked={on && has('like')} onLike={() => mark('like', !has('like'))} publish={t === 'mine' && on && pg.id.startsWith('pg_') && !pg.kept ? { on: sent[pg.id] ?? pg.lounge === true, onTap: () => send(pg) } : undefined} onTurn={faces.has(pg.id) ? () => setFlip((f) => f + 1) : undefined} turned={pressedOf(faces.get(pg.id), spun)} onMore={() => setMore(true)} onFocus={() => setFocus(!focus)} focused={focus} play={plays.has(pg.id)}
              said={t === 'lounge' && !pg.id.startsWith('pg_') ? { count: counts[pg.id] ?? pg.comments ?? 0, onOpen: () => setSaid(true) } : undefined} onFork={forkable(t, pg.id) ? fork : undefined} />}
            {v && <Info pages={ps} at={v.at} railed={t === 'mine' && v.all.length > 0} takes={on && takesIn(pg) > 1 ? { at: pg?.take ?? 0, n: takesIn(pg) } : undefined} onTake={on ? (i) => pg && setChosen((c) => new Map(c).set(pg.subject ?? pg.id, i)) : undefined} onAt={on ? (i) => hands.current[sl].current?.to(i) : undefined} onTurn={on ? (s) => hands.current[sl].current?.key(s) : undefined} />}
          </>;
          return <div key={sl} className="face" data-on={on ? '' : undefined} data-lean={dest ? '' : undefined} inert={!on} style={{ transform: faceTransform(rest && !lean, on, sl) }}>
            {gallery ? <>
              <Gallery pages={ps} at={v!.at} rail={lane} reading={rd !== null} onShown={first} onOpen={(i, from) => { setAt(i); setReading({ from }); }} />
              {rd && pg && framesOn(on, rest) && !closed && <Opened from={rd.from} pageId={pg.id} leave={leave} onFold={setFolding} onGone={() => { setFolding(false); setReading(null); }}>{page}</Opened>}
            </> : <>{ps.length > 0 && framesOn(on, rest) && !closed && page()}</>}
            {t === 'mine' && v && !closed && (firstDue(v.all, Boolean(me?.person)) ? <First busy={false} onGo={() => begin(me?.person ? 'home' : 'hello')} ko={ko} /> : <Tiffins pages={v.all} on={sh} onPick={(c) => { setChannel(c); setAt(0); }} onNew={newTiffin} />)}
          </div>;
        })}
      </div>{tab === 'mine' && askedMine && me && !me.person && !closed && <Locked pages={held.lounge?.all ?? []} way={signInWay(me)} />}{closed && <Shut why={closed} behind={held.lounge?.all.find((p) => p.id.startsWith('pg_') && p.cover)} onLounge={() => { unshut(); setTab('lounge'); }} signIn={closed === 'private' && me && !me.person ? wayBack(me, sharedPage!) : undefined} />}</div>
      <Header tab={tab} onTab={(t) => { if (closed) unshut(); if (t === 'mine') setAskedMine(true); setTab(t); }} onMark={onMark} me={me} onAgents={() => setCurtain('open')} onPerson={() => setProfile(true)} />
      {calm && quiet && !focus && <div className="wake" aria-hidden="true" />}
      <button className="focus-exit tap" type="button" aria-label="Close" data-on={focus ? '' : undefined} tabIndex={focus ? 0 : -1} aria-hidden={!focus} onClick={() => setFocus(false)}><i><Close /></i></button>
    </div>
    {stage === 'pushed' && <button className="curtain-back" type="button" aria-label="Back to the page" data-sound="none" style={{ top: bottom }} onClick={() => setCurtain('closed')} />}
    <Curtain ko={ko} first={firstVisit} docked={panel > 0} state={curtain} steps={steps} turns={turns} onState={setCurtain} onAnswer={answer} onBack={back} onBottom={setBottom} />
    {said && page && <Comments page={page} me={me?.person ? { name: me.person.name, picture: me.person.picture } : null} onClose={() => setSaid(false)} onCount={(n) => setCounts((c) => ({ ...c, [page.id]: n }))} onNeedSignIn={() => { setSaid(false); begin('hello'); }} />}
    {more && page && <More page={page} favorite={has('favorite')} reported={has('report')} onClose={() => setMore(false)} viaKey={page.id === sharedPage ? sharedKey : null}
      onKey={(key) => { const id = page.id; setAll((a) => a.map((x) => (x.id === id ? { ...x, key: key ?? undefined } : x))); }}
      onFavorite={() => mark('favorite', !has('favorite'))} onShare={() => { setMore(false); void share(); }} onReport={() => mark('report', true)}
      onCopy={() => { const url = linkOf(location.origin, page);
        return (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(() => true, () => false).then((ok) => { if (!ok) { setMore(false); notify({ title: 'Link not copied', line: url, color: page.color }); } return ok; }); }}
      onHide={() => { const id = page.id; setMore(false); setAll((a) => a.filter((x) => x.id !== id)); void api.hidePage(id, true);
        notify({ title: 'Hidden from Mine', line: 'Tap to undo', ms: 10_000, onTap: () => void api.hidePage(id, false).then(() => setFresh((f) => f + 1)) }); }}
      onDelete={() => {
        // Gone from Mine at once; deleted for good only after the ten seconds to undo.
        const id = page.id; setMore(false); setAll((a) => a.filter((x) => x.id !== id));
        const t = window.setTimeout(() => void api.deletePage(id), 10_000);
        notify({ title: 'Deleted', line: 'Tap to undo', ms: 10_000, onTap: () => { clearTimeout(t); setFresh((f) => f + 1); } });
      }} />}
    {profile && me && <Profile me={me} marks={marks} plan={rail?.chatgpt ?? null} hermes={hermes} onHermesOff={async (name) => { await api.hermesOff(name); setHermes(await api.hermes()); }} start={profile === 'hermes' ? 'hermes' : undefined}
      link={linking} onSeated={async () => { setLinking(null); setHermes(await api.hermes()); }}
      opensOn={opensOn} onOpensOn={(t) => { localStorage.setItem(OPENS, t); setOpensOn(t); }}
      autoNext={autoNext} onAutoNext={(on) => { localStorage.setItem(NEXT, on ? '1' : '0'); setAutoNext(on); }}
      turning={pageTurn} onTurning={pickTurn} ko={talksKorean(turns.findLast((x) => x.answer)?.answer ?? '', navigator.language)}
      onBack={() => setProfile(false)} onOpen={(t) => { setProfile(false); setTab(t); setFresh((f) => f + 1); }}
      onTiffin={(id) => { opening.current = `t-${id}`; toPage.current = false; setProfile(false); setTab('mine'); setFresh((f) => f + 1); }}
      onNewTiffin={() => { setProfile(false); begin('home'); }} onAbout={() => { setProfile(false); begin('about'); }}
      onChanged={async () => setMe(await api.me())} onPlan={async (b) => { await api.plan(b); setRail(await api.rail()); }}
      onLogout={() => { setProfile(false); void api.out().then(async () => { setMe(await api.me()); notify({ title: 'Signed out' }); }); }}
      onDelete={() => { setProfile(false); void api.wipe().then(async () => { setMe(await api.me()); notify({ title: 'Your data is deleted' }); }, () => notify({ title: 'That did not go through' })); }}
      onTest={() => { setProfile(false); setTurns([{ step: 'test' }]); setCurtain('open'); void api.testIn().then(async () => { setMe(await api.me()); setTurns([{ step: 'born' }]); }); }}
      onSay={(title) => notify({ title })} />}
    <Notice note={focus ? null : notes[0] ?? null} onDone={() => setNotes((q) => q.slice(1))} />
    <Player />
  </div>;
}

/** The products that could lead a tiffin, by their first photo: one tap picks. */
function Leads({ leads, onPick }: { leads: Lead[]; onPick: (name: string) => void }): JSX.Element {
  return <div className="leads">{leads.map((l) => <button key={l.name} className="lead tap" type="button" onClick={() => onPick(l.name)}>
    <img src={l.image} alt="" loading="lazy" /><span>{l.name}</span>
  </button>)}</div>;
}
