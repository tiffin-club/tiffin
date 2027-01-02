import { lensOf, type Eye, type Lens } from './Camera.js';
import { listen } from './listen.js';
import { turnsPage } from './posture.js';
import { BACK, FRONT, keptBack, keptFront, standFront, turnBack } from './face.js';
import { inTurn, turnOver as turnFrame } from './turn.js';
import { deviceInsets, lieNow } from './stage.js';
import { clearOf } from './rowed.js';
import { levels } from './Sound.js';
import { keepsOff } from './Whole.js';
import { laidEdges } from './gestures.js';
import { titleParts } from './titleparts.js';
import { boxOf, FOOT_AIR, footAt, footClear, footFree, footUp, litDown, safeQuery, sidesUp, TOP_KEPT, wordsOf, type Mark, type Rect, type Safe } from './safe.js';
import { comes, laidIn, laidNow, offersOf, onTake, playSrc, pressedNow, restNow, take, takenNow, tongueAsked, turnIn, versionOf, askPath } from './inplace.js';
import { edgeOf, keyStep, offsetOf, stepOf, sweeper, type Axis } from './swipe.js';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type JSX } from 'react';
import type { PageInfo } from './api.js';
import { clipOf, foldOf, rampOf, REACH, settleMs } from './fold.js';
import { useAcross, type Rail } from './across.js';
import { gripOf, inPage, type Grip, type Hand } from './stow.js';
import { heardFromPage, setMood } from './sound/air.js';
import { frameName } from './kept.js';
import { hear, unheard } from './sound/heard.js';
import { layerOf, playedTurning, poseOf, sideOf, wheeler, type Turning } from './turning.js';
import { Passing } from './Passing.js';
import { NUDGE_MS, drawn, groundUnder, isShot, standsBy, waitStyle } from './ready.js';
import { backAgain, leftFrom } from './left.js';
import { liveLoop } from './live.js';
import { phoneRelay, type Phone, type PhoneRelay, type Shown } from './phone.js';
import { phoneSays, watchPhone, type Who } from './consent.js';
import { SENSES } from './senses.js';
import { linkOf } from './stand.js';
import { sensorRelay } from './sensors.js';
import { askFrames } from './askframe.js';

/** The device's own place, rounded to about a kilometre, once the person has asked for the weather where they are. */
const HERE = 'tiffin.here';
/** How long a turn settles once let go (styles.css `.pages[data-settle]`). */
const SETTLE_MS = 360;
/** A drag the app stops hearing from this long (no move, no 'holding') is put back where it began (#570). */
export const LOST_MS = 450;
/**
 * P0-4 (audit 12-21): a drag the bridge kept saying 'holding' on, every 100 ms, with no move and no release (seen once after
 * Share's system sheet), left the stage a page's width aside for a minute and more. 'holding' keeps a drag only this long
 * after its last move; then it is put back as if lost.
 */
export const STILL_MAX = 2500;
/** Whether a 'holding' still keeps a drag that last moved at `moved`. */
export const keepsHolding = (now: number, moved: number): boolean => now - moved < STILL_MAX;
/** How long a key, wheel or dot waits for the page it goes to to draw before it turns anyway (#570). */
export const MOUNT_WAIT = 150;

/** What a played page's bridge says (src/play/bridge.ts), and 'locate' from the weather page (src/weather/weather.ts). */
export type Said = { tiffin: string; /** A work turned to another tongue where it stands asks to come in anew ('tongue'). */ anew?: unknown; /** The colour under the ⋯ (the bridge's 'foot'; the ✕'s is `c`). */ more?: unknown; /** The motion sensors a page listens for, and whether to ask the person (the bridge's 'sensors'). */ want?: unknown; ask?: unknown; /** What of the phone it wants held on, and for which document (the bridge's 'device'). */ of?: unknown; on?: unknown; doc?: unknown; title?: unknown; text?: unknown; files?: unknown; pattern?: unknown; /** A mouse that asks for nothing of the app's: held down, or over a game being played. */ quiet?: boolean; /** A release the bridge (or the app's watch) gives up on: it puts the drag back, never turns. */ cancel?: boolean; /** A touch on what the page claims (the bridge's 'touch'). */ claimed?: boolean; c?: string; t?: number; d?: number; dx?: number; dy?: number; v?: number; url?: string; key?: string; /** A key held with Ctrl or Cmd, for the line (the bridge's `across`). */ across?: boolean; n?: number; /** Where its words stand, and whether it says its own name (the bridge's `words`). */ at?: unknown; named?: boolean; /** A tap by a finger (the bridge's `tap`). */ touch?: boolean; op?: string; body?: unknown; /** The face a page that turns shows (the bridge's 'face'). */ back?: boolean; /** The page that sent its frame away (the bridge's 'left'). */ page?: string; /** The bridge's own name for this document (the bridge's 'bridge'), and the work's one-time ticket for an ask it proposed (the bridge's 'ask'). */ nonce?: unknown; ticket?: unknown };

/** What a page may ask the app for (the bridge's tiffin.load / action / feedback), and how the app asks tiffin. */
const ASKS: Readonly<Record<string, 'GET' | 'POST'>> = { load: 'GET', action: 'POST', feedback: 'POST', command: 'POST' };

/** How long an ask from the page a turn is bringing on waits for it to come on stage before it is answered OFF_STAGE (#570 ③). */
export const ASK_WAIT = 3000;

/** A page in Focus proposed words with tiffin.ask(): what it wants said, and which call to answer. The app shows them (PageAsk.tsx); one tap there posts or cancels. */
export interface PageAskRequest { id: string; n: number; body: unknown; key: string | null; /** None for one that comes back after signing in: the page that asked went with it. */ to: Window | null; /** The work's ticket for an ask it proposed (src/ask/ticket.ts), from the page it was served as. */ ticket?: string }

/** Answers a page's ask without asking tiffin: OFF_STAGE (not on the stage), LEFT (taken off while it asked). The bridge then never waits out its 8 s. */
export function refuse(m: Said, to: Window, error: 'OFF_STAGE' | 'LEFT' | 'NO_GESTURE'): void {
  try { to.postMessage({ tiffin: 'answer', n: m.n, ok: false, body: { error } }, '*'); } catch { /* the frame is gone */ }
}

/** Asks tiffin for a page, as the person, and answers the page that asked. Only a bundled page (pg_) has a runtime. */
async function answer(id: string, m: Said, to: Window, key?: string | null): Promise<void> {
  const method = ASKS[m.op ?? ''];
  let ok = false, body: unknown = { error: 'NOT_HERE' };
  if (method && id.startsWith('pg_')) {
    try {
      const r = await fetch(askPath(id, m.op!, key), { method, credentials: 'same-origin', headers: method === 'POST' ? { 'content-type': 'application/json', 'x-tiffin': '1' } : {}, ...(method === 'POST' ? { body: JSON.stringify(m.body ?? {}) } : {}) });
      ok = r.ok; body = await r.json();
    } catch { body = { error: 'OFFLINE' }; }
  }
  to.postMessage({ tiffin: 'answer', n: m.n, ok, body }, '*');
}

/** How long a new version takes to come in over the one playing (styles.css `[data-coming]`). */
const SWAP_MS = 360;
/** How long after it was let go of a frame's own last word may still come. */
const LET_GO_MS = 1000;
/** A press the page has not called a still one by now moved something in it, or was a long one. */
const STILL_MS = 450;

/** What the foot asks of the pages: a step on or back as a key takes it, or the page a dot names. */
export type Turner = { key: (s: 1 | -1) => void; to: (i: number) => void; /** The page on stage has changed (its version): the new one comes in over it once it has drawn. */ fresh: (id: string, v: number, done?: () => void, was?: number | string) => void; /** The page on stage in the tongue works are asked for in now, where it stands; false for one that is to come in anew for it. */ tongue: () => boolean; /** The page on stage from its start again (the pause menu's Restart). */ again: () => void; /** The person's answer to what the page asks of the phone, and taking it back (phone.ts). */ phone: Pick<PhoneRelay, 'answer' | 'stop' | 'again' | 'recheck' | 'pass'>; /** The person's eye on the page (Camera.tsx); null, the page's own again. */ look: (eye: Eye | null) => void };

/**
 * The pages of a tiffin, side by side (the Lounge: one under the next): a drag along the tab's axis turns the page and
 * settles on the nearest page (swipe.ts). The page on stage and its two neighbours are loaded; the others wait. Only the page on stage is heard, and it
 * is held while something covers it.
 */
export function Pages({ axis, pages, at, onAt, covered, goes = false, under = false, paused = false, looked = false, onLens, onFirst, flip, turning = 'push', rail, stow, onTone, focus = false, onPlay, onFace, onSpin, onBeyond, hand, onPhone, onIn, onOut, onTap, onAway, onHand, game = false, onUp, onMoved, onNamed, onRoom, onPageAsk, foot = '', handed = false }: { /** Its touches are all the work's own: no edge of it turns to another. */ handed?: boolean; /** A page proposed words with tiffin.ask() (the bridge's 'ask', op 'ask'): the app shows them and the person's one tap sends them to their own AI. */ onPageAsk?: (r: PageAskRequest) => void; /** Whether the page on stage leaves the foot of the screen free, once it has told where its words and controls stand (its id), or no more (null): where it does not, the app's line waits behind the ⋯. */ onRoom?: (id: string | null) => void; /** A page no longer stands as it opened: it was scrolled, or a control of its own was pressed; or it was loaded anew, and does. */ onMoved?: (id: string, moved: boolean) => void; /** What the app draws at the foot, named: another, and where it stands is found anew. */ foot?: string; /** The page on stage is a game: its foot is its own, and the app's marks keep off its controls and are away while it is played. */ game?: boolean; /** A finger is down on it, or the last one lifted (the bridge's 'hand'). */ onHand?: (on: boolean) => void; /** A game on stage is being played (the bridge's 'away'): the app's marks go. */ onAway?: () => void; /** The page on stage says its own name, or not (the bridge's 'words'): the app does not say it again. */ onNamed?: (named: boolean) => void; /** The page on stage has drawn (its id). */ onUp?: (id: string) => void; /** A short tap on the page in Focus that the page has no use for: it is called back (setback.ts). */ onTap?: () => void; /** Which way the tab turns its pages (swipe.ts). */ axis: Axis; pages: PageInfo[]; at: number; onAt: (i: number) => void; covered: boolean; /** What covers it is a sheet of its own: the work goes on under it, and hears no press. */ goes?: boolean; /** Something the app drew lies over the page, which plays on: the phone is not the page's meanwhile. */ under?: boolean; /** Under the pause menu (Pause.tsx): the page stands whole, in Focus too. */ paused?: boolean; /** Paused, with the camera open and the work going on under it. */ looked?: boolean; /** How the page on stage can be looked at (Camera.tsx), or that it cannot. */ onLens?: (id: string, lens: Lens | null) => void; onFirst: () => void; flip: number; /** How the pages turn up and down, as the person chose (turning.ts); sideways tabs slide. */ turning?: Turning; /** A sweep along the screen of an up-and-down tab goes on (+1) or back (-1) along the line of tiffins and tabs; can says whether there is a place to go. */ rail?: Rail; /** Mine's page over its gallery (stow.ts): a sweep to the right folds it into its card, a sweep to the left goes along the rail; up turns to the next page. */ stow?: { drag: (m: Hand) => void; release: (m: Hand) => void }; /** The colour at the top of the page playing, as it says. */ onTone?: (c: string, /** At its foot: under the ✕ and the line, or under the ⋯. */ at?: 'foot' | 'more') => void; /** Focus (focus.ts): the page has the whole screen and every drag, key and tap on it is its own, none the app's. */ focus?: boolean; /** A page says it is played with the hands (the bridge's 'play'): its id. */ onPlay?: (id: string) => void; /** A page with a front and a back says which it shows (the bridge's 'face'). */ onFace?: (id: string, back: boolean) => void; /** A turn over starts (true) and has come round (false). */ onSpin?: (on: boolean) => void; /** A turn past the first or last page (Mine, reach.ts crossTo): true where it went on to the tiffin beside; false gives a little and comes back. */ onBeyond?: (step: 1 | -1) => boolean; /** The way the foot turns these pages (Rail.tsx Info): the same turn a key plays. */ hand?: { current: Turner | null }; /** What the page in Focus asks of the phone, and what it has of it (phone.ts). */ onPhone?: (s: Shown) => void; /** A tap on the page out of Focus, or the second of a double tap (the bridge's 'enter'): go into Focus. */ onIn?: () => void; /** A pull down from the page's top edge in Focus (the bridge's 'down'): come out of it. */ onOut?: () => void }): JSX.Element {
  const frames = useRef<Record<string, HTMLIFrameElement | null>>({});
  // Live (live.ts): a page that moves with its API is asked for its values only while it is on stage and watched.
  const lives = useRef<ReturnType<typeof liveLoop> | null>(null);
  lives.current ??= liveLoop({
    ask: async (id, key) => {
      const r = await fetch(`/api/pages/${id}/live${key ? '?k=' + encodeURIComponent(key) : ''}`, { credentials: 'same-origin' }).catch(() => null);
      return r ? { status: r.status, body: await r.json().catch(() => null) } : null;
    },
    send: (id, set, at) => frames.current[id]?.contentWindow?.postMessage({ tiffin: 'data', set, at }, '*'),
    now: () => Date.now(), later: (fn, ms) => window.setTimeout(fn, ms), cancel: (t) => window.clearTimeout(t),
  });
  const line = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(0);
  const [settle, setSettle] = useState(false);
  const across = useAcross(rail);
  const railRef = useRef(rail); railRef.current = rail;
  /** ← and → step the page's takes where it has them (takes.ts), before they turn the page: true where it did. */
  const sideKey = (k: string): boolean => {
    const st = k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0;
    if (!st || !railRef.current?.take?.(st)) return false;
    across.step(st);
    return true;
  };
  const stowRef = useRef(stow); stowRef.current = stow;
  /** What the finger now on an opened page is doing, from its first move to its release. */
  const grip = useRef<Grip | null>(null);
  /** Mine's leaves, each how far over it is (0 flat, 1 turned) while a finger or a settling has hold of it; else it lies by its place (turned if behind the page on stage). */
  const [leaf, setLeaf] = useState<Record<string, number>>({});
  const leafRef = useRef(leaf); leafRef.current = leaf;
  /** The size of the stage itself: the pages lie below the status bar, so it is not the window's (the fold is drawn in the stage's own pixels). */
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight });
  const sizeRef = useRef(size); sizeRef.current = size;
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const read = (): void => setSize((o) => (o.w === el.clientWidth && o.h === el.clientHeight ? o : { w: el.clientWidth, h: el.clientHeight }));
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const settling = useRef(new Map<string, { from: number; to: number; t0: number; ms: number }>());
  /**
   * The one page loaded beside the page on stage, only while a turn needs it (#570): the one a drag reaches for, the one a
   * key goes to, or the one a turn leaves, until it has settled. At rest the page on stage is the only page loaded.
   */
  const [pair, setPair] = useState<string | null>(null);
  const pairRef = useRef(pair); pairRef.current = pair;
  const parting = useRef(0);
  const pairWith = (id: string | null, ms = 0): void => { clearTimeout(parting.current); if (pairRef.current !== id) setPair(id); pairRef.current = id; if (id && ms) parting.current = window.setTimeout(() => setPair(null), ms); };
  useEffect(() => () => clearTimeout(parting.current), []);
  const frame = useRef(0);
  const still = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches);
  /** The turn played (less motion asked: the fade), and whether it is the folding leaf: Mine's, and Focus's from one work to the next (owner 2026-12-20: paper, not the cube). */
  const played = playedTurning(turning, still.current), paper = played === 'paper' && (axis === 'y' || focus);
  /** Nothing moving: no finger, no settling. The cube's page on stage then lies flat (turning.ts poseOf). */
  const [rest, setRest] = useState(true);
  const resting = useRef(0);
  const stir = (ms = 0): void => { clearTimeout(resting.current); setRest(false); if (ms) resting.current = window.setTimeout(() => setRest(true), ms); };
  useEffect(() => () => clearTimeout(resting.current), []);
  const wheel = useRef(wheeler());
  const leafOf = (id: string): number => leafRef.current[id] ?? ((pages.findIndex((p) => p.id === id) < at) ? 1 : 0);
  const step = (now: number): void => {
    frame.current = 0;
    const vals: Record<string, number> = {}, done: string[] = [];
    settling.current.forEach((a, id) => { const t = Math.min(1, (now - a.t0) / a.ms); vals[id] = a.from + (a.to - a.from) * t * t * (3 - 2 * t); if (t >= 1) done.push(id); });
    done.forEach((id) => settling.current.delete(id));
    setLeaf((l) => { const n = { ...l, ...vals }; done.forEach((id) => delete n[id]); return n; });
    if (settling.current.size) frame.current = requestAnimationFrame(step);
  };
  /** Lets a leaf go on to `to` from wherever it is, as slowly as its way is long: the paper settles, it is not thrown. */
  const settleLeaf = (id: string, to: number, v?: number): number => {
    const from = leafOf(id);
    if (still.current || from === to) { settling.current.delete(id); setLeaf((l) => { const n = { ...l }; delete n[id]; return n; }); return 0; }
    const a = { from, to, t0: performance.now(), ms: settleMs(Math.abs(to - from), v, sizeRef.current.h) };
    settling.current.set(id, a);
    setLeaf((l) => ({ ...l, [id]: from }));
    if (!frame.current) frame.current = requestAnimationFrame(step);
    // The frames may never come (a starved or hidden window): the leaf still lies where it was let go to, on time.
    window.setTimeout(() => { if (settling.current.get(id) === a) { settling.current.delete(id); setLeaf((l) => { const n = { ...l }; delete n[id]; return n; }); } }, a.ms + 250);
    return a.ms;
  };
  // A new list of pages lets every leaf go; the same pages handed again (a refresh mid-drag) do not.
  const ids = pages.map((p) => p.id).join(' ');
  useEffect(() => { settling.current.clear(); setLeaf({}); }, [ids]);
  // What a page let go of (its frame gone) is forgotten with it: its leaf, its settling and the frame it drew in.
  useEffect(() => {
    const kept = new Set([pages[at]?.id, pair]);
    for (const id of settling.current.keys()) if (!kept.has(id)) settling.current.delete(id);
    setLeaf((l) => (Object.keys(l).every((id) => kept.has(id)) ? l : Object.fromEntries(Object.entries(l).filter(([id]) => kept.has(id)))));
    for (const set of [setDrew, setStood]) set((d) => ([...d.keys()].every((id) => kept.has(id)) ? d : new Map([...d].filter(([id]) => kept.has(id)))));
  }, [at, pair, ids]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  /** Mine turns a leaf over: on to the next page (1), back to the one behind (-1), or the leaf let go where it was (0). */
  const turn = (st: number, v?: number): void => {
    const stage = pages[at], back = pages[at - 1];
    const ok = (st === 1 && at < pages.length - 1) || (st === -1 && at > 0);
    if (!ok && st && onBeyond?.(st as 1 | -1)) return;
    let ms = 0;
    if (ok && st === 1) ms = settleLeaf(stage!.id, 1, v);
    else if (ok) ms = settleLeaf(back!.id, 0, v);
    else { if (stage) ms = settleLeaf(stage.id, 0, v); if (back) ms = Math.max(ms, settleLeaf(back.id, 1, v)); }
    // The page turned from stays loaded while its leaf settles; let go where it was, the one reached for does.
    pairWith(ok ? stage?.id ?? null : pairRef.current, ms + 60);
    if (ok) onAt(at + st);
  };
  /** The page playing has a front and a back a tap can turn between (it said 'face'). */
  const timed = useRef(false);
  /** The page on stage shows its back (it said 'face'): up and down turn it to its front first, and turn no page. */
  const backNow = useRef(false);
  /** The pages that said they have a back (the bridge's 'face', said once, as a neighbour or on stage). */
  const backs = useRef(new Set<string>());
  /** A turn was asked: the face the page says next is the one the person chose. */
  const chose = useRef(false);
  const coveredRef = useRef(covered); coveredRef.current = covered;
  // Under a sheet of its own the work goes on, seen and heard; only the presses are the sheet's.
  const rests = useSyncExternalStore(onTake, restNow), held = (covered && !goes) || rests, heldRef = useRef(held); heldRef.current = held;
  /** Under the pause menu: the page takes nothing, and `still` holds it whole (the bridge's `stand`), not the hold a sheet tells. */
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const inRef = useRef(onIn); inRef.current = onIn;
  const outRef = useRef(onOut); outRef.current = onOut;
  const pageAskRef = useRef(onPageAsk); pageAskRef.current = onPageAsk;
  const tapRef = useRef(onTap); tapRef.current = onTap; const awayRef = useRef(onAway); awayRef.current = onAway; const handRef = useRef(onHand); handRef.current = onHand; const gameRef = useRef(game); gameRef.current = game; const movedRef = useRef(onMoved); movedRef.current = onMoved; const pressed = useRef(0);
  const current = pages[at];
  // The key of the link each page was opened by, for what the app asks tiffin on its behalf (askPath).
  const keys = useRef<Record<string, string | undefined>>({});
  keys.current = Object.fromEntries(pages.map((p) => [p.id, p.key]));
  // The name the bridge of each page's document gave itself as it loaded (src/play/bridge.client.js): an ask is taken only
  // with it, never one the page posted itself. Empty where the frame was made anew, until its bridge says it.
  const bridgeAsk = useRef(new Map<string, string>());
  // A page's frame ref is made once for its id (askframe.ts): an inline ref is called null then el on every render by React 19,
  // which forgot the name the bridge gave itself (12-28: every tap refused NO_GESTURE).
  const frameGone = useRef<(id: string) => void>(() => undefined);
  frameGone.current = (id: string): void => { settleAsks(id, 'LEFT'); delete srcs.current[id]; };
  const askFrame = useRef<((id: string) => (el: unknown) => void) | null>(null);
  const frameOf = (askFrame.current ??= askFrames(frames, bridgeAsk, (id) => frameGone.current(id)));
  // Focus goes on with the page in place (inplace.ts, owner 12-21): opening on a Lounge card's page that has played, Focus takes
  // that same frame as it stands, instead of loading the page again from its start. It stays where it is in the Lounge, laid
  // over this stage (styles.css `[data-focus]`), is answered and told the stage as a frame of this stage is, and is given back,
  // held, when Focus closes or turns away from it.
  const takenId = useSyncExternalStore(onTake, takenNow);
  const offeredFor = (id: string): HTMLIFrameElement | undefined => {
    // The card the press was on: of a page's cards on the face that is on, the one most on screen.
    // Two cards of a page can stand on the same spot (the featured shelf over the Lounge's): the one pressed is the one taken.
    const seen = (el: HTMLIFrameElement): number => {
      const r = el.getBoundingClientRect();
      return (el.parentElement === pressedNow() ? 1e9 : 0) + Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
    };
    return offersOf<HTMLIFrameElement>(id).filter((el) => el.isConnected && el.closest('.face')?.hasAttribute('data-on')).sort((a, b) => seen(b) - seen(a))[0];
  };
  /*
   * The page on stage changed while it plays (Hermes answered, or an earlier change was brought back). The new version loads
   * unseen over the one playing, which stays as it stands, and comes in once it has drawn: no reload, no cover, no blink.
   * `was`: this stage's own frame before it; none where the page playing is a card's own frame (inplace.ts).
   */
  const [swap, setSwap] = useState<{ id: string; n: number; was: { n: number; src: string } | null; card: HTMLIFrameElement | null; done?: () => void } | null>(null);
  const swapRef = useRef(swap); swapRef.current = swap;
  const turns = useRef<Record<string, number>>({}), letGo = useRef<Record<string, number>>({});
  /** The page whose frame plays an earlier version of it: gone from the stage, it is the present one again. */
  const earlierOf = useRef<string | null>(null);
  const freshen = (id: string, v: number, done?: () => void, earlier?: number | string): void => {
    if (current?.id !== id) return;
    comes(true);
    const on = swapRef.current?.id === id ? swapRef.current : null, n = turns.current[id] ?? 0, card = takenNow() === id ? frames.current[id] ?? null : null;
    const was = on ? on.was : card ? null : { n, src: srcOf(current) };
    turns.current[id] = n + 1;
    srcs.current[id] = playSrc(id, current.key, now, v, earlier); earlierOf.current = earlier ? id : null;
    // The old frame stood; the new one does not yet, and is not shown until it says so.
    for (const set of [setDrew, setStood]) set((d) => new Map([...d].filter(([k]) => k !== id)));
    setSwap({ id, n: n + 1, was, card: on ? on.card : card, ...(done ? { done } : {}) });
  };
  /** The frame turned to another tongue where it stands: it may ask, once, to come in anew (a canvas drawn but once). */
  const turned = useRef<HTMLIFrameElement | null>(null);
  const holds = (id: string): boolean => takenId === id || (focus && id === current?.id && !frames.current[id] && Boolean(offeredFor(id)));
  /** How the taken frame stands this render: the pose its own frame here would have (a turn's slide, pose, fold), copied onto it. */
  const takenLook = useRef<CSSProperties | null>(null);
  /** The frame each page said it drew its first frame in (the bridge's 'ready'): until then the stage keeps its colour (ready.ts). */
  // Keyed by the frame element, not its window: WebKit's window of a sandboxed frame is not the same object at each read
  // (the staging iPhone check, 12-15, kept the colour over a drawn page), while the element is, until the frame is made again.
  const [drew, setDrew] = useState<ReadonlyMap<string, HTMLIFrameElement>>(() => new Map());
  const drewRef = useRef(drew); drewRef.current = drew;
  // Only of the frame that holds the page now: the clock of one already gone (below, onLoad) ended over the version that took its place, and hid it.
  const drewIn = (id: string, el: HTMLIFrameElement | null | undefined): void => { if (el && frames.current[id] === el) setDrew((d) => (d.get(id) === el ? d : new Map(d).set(id, el))); };
  /** The frame each page stands in, its own picture on its screen (the bridge's 'pictured') or its files in and no loader of its own up ('settled'): until then its poster stays over it. */
  const [stood, setStood] = useState<ReadonlyMap<string, HTMLIFrameElement>>(() => new Map());
  /** The frames that said they are still loading ('waiting'). */
  const waits = useRef(new WeakSet<HTMLIFrameElement>());
  const stoodIn = (id: string, el: HTMLIFrameElement | null | undefined): void => { if (el && frames.current[id] === el) setStood((d) => (d.get(id) === el ? d : new Map(d).set(id, el))); };
  // The air a page asked for lasts while it is on stage; the next page starts from the tone's own.
  useEffect(() => () => setMood(null), [current?.id]);
  // The page on stage is the one that is heard, covered or not: held, it stops by itself. As it is drawn each time: a new version is a new frame.
  useEffect(() => { const el = current ? frames.current[current.id] : null; if (!el) return; hear(el); return () => unheard(el); });
  const win = (): Window | null => (current ? frames.current[current.id]?.contentWindow ?? null : null);
  const tell = (m: object, hand: Transferable[] = []): void => { win()?.postMessage(m, '*', hand); };
  const tellRef = useRef(tell); tellRef.current = tell;
  /** The phone's tilt and motion, for the page played in Focus while nothing is over it (sensors.ts). */
  const [sensors] = useState(() => sensorRelay(window, (m) => tellRef.current(m)));
  useLayoutEffect(() => { sensors.hold(held || paused); }, [held, paused]);
  useLayoutEffect(() => { sensors.play(focus && current ? current.id : null); }, [focus, current?.id]);
  /** What of the phone that page may have: the screen kept awake, a buzz in the hand, what it shares or copies in a tap, and, once the person says yes, where they are, the camera and the microphone (phone.ts). */
  const linkRef = useRef(''); linkRef.current = current ? linkOf(location.origin, current) : '';
  // The version is the one its frame plays, which a list just read may already be past.
  const whoRef = useRef((): Who => ({ id: '', v: null })); whoRef.current = () => ({ id: current?.id ?? '', v: current ? new URL(frames.current[current.id]?.src || location.href).searchParams.get('v') : null, ...(current ? { as: { title: current.title, color: current.color, cover: current.cover } } : {}) });
  const phoneRef = useRef(onPhone); phoneRef.current = onPhone;
  const [phone] = useState(() => phoneRelay({ document, navigator, performance, localStorage, matchMedia: (q: string) => matchMedia(q), senses: SENSES, says: phoneSays } as unknown as Phone, (m, hand) => tellRef.current(m, hand as Transferable[]), () => ({ link: linkRef.current, who: whoRef.current() }), (now) => phoneRef.current?.(now)));
  useLayoutEffect(() => { phone.hold(held || paused || under); }, [held, paused, under]);
  useLayoutEffect(() => { phone.play(focus && current ? current.id : null); }, [focus, current?.id]);
  useEffect(() => { watchPhone(); return () => { sensors.play(null); phone.play(null); }; }, []);
  // Front to back and back again, as one turn in depth (turn.ts); a page with no front and back has nothing to turn.
  // Every ask for a turn goes through the one queue (turn.ts `inTurn`); a page change drops what waits.
  const turnNow = useRef<() => Promise<void>>(async () => undefined);
  turnNow.current = () => {
    if (!current) return Promise.resolve();
    chose.current = true;
    onSpin?.(true);
    return turnFrame(frames.current[current.id], () => tell({ tiffin: 'flip' })).finally(() => onSpin?.(false));
  };
  const queue = useRef(inTurn(() => turnNow.current()));
  const turnOver = (): void => queue.current.ask();
  useEffect(() => { queue.current.drop(); }, [current?.id]);

  const go = (i: number): void => {
    if (paper) { turn(Math.sign(i - at)); return; }
    if ((i < 0 || i >= pages.length) && onBeyond?.(i < 0 ? -1 : 1)) { setDrag(0); pairWith(null); return; }
    const on = i >= 0 && i < pages.length && i !== at;
    // The page left (or, put back, the one reached for) stays loaded until the turn has settled, then only the page on stage is.
    pairWith(on ? pages[at]?.id ?? null : pairRef.current, SETTLE_MS + 60);
    stir(SETTLE_MS + 60); setSettle(true); setDrag(0); if (on) onAt(i);
  };
  /** A turn with no drag before it (a key, the wheel, a dot): the page it goes to is loaded first, and the turn starts once it drew, or after MOUNT_WAIT. */
  const waiting = useRef<{ id: string; run: () => void; t: number } | null>(null);
  const loadThen = (i: number, f: () => void): void => {
    const id = pages[i]?.id;
    if (waiting.current) { clearTimeout(waiting.current.t); waiting.current = null; }
    if (!id || frames.current[id]) { f(); return; }
    pairWith(id);
    const run = (): void => { if (waiting.current?.id !== id) return; clearTimeout(waiting.current.t); waiting.current = null; f(); };
    waiting.current = { id, run, t: window.setTimeout(run, MOUNT_WAIT) };
  };
  /** A key turns the page; at the first or last page it gives the little a finger gets there and comes back: the end is felt, not told. */
  const key = (s: 1 | -1): void => {
    if (backNow.current) { turnOver(); return; }
    const o = edgeOf(at, pages.length, s);
    if (!o || onBeyond?.(s)) { if (!o) loadThen(at + s, () => go(at + s)); return; }
    if (still.current) return;
    const p = pages[at];
    if (paper) { if (s === 1 && p) { setLeaf((l) => ({ ...l, [p.id]: .1 })); window.setTimeout(() => settleLeaf(p.id, 0), 160); } return; }
    stir(SETTLE_MS + 220); setSettle(true); setDrag(o); window.setTimeout(() => setDrag(0), 160);
  };
  if (hand) hand.current = { key, fresh: freshen, tongue: () => { for (const [id, f] of Object.entries(frames.current)) if (id !== current?.id) turnIn(f); const f = current && frames.current[current.id]; turned.current = turnIn(f) && f ? f : null; return Boolean(turned.current); }, again: () => { if (current) { letGo.current[current.id] = Date.now(); bridgeAsk.current.delete(current.id); phone.anew(); tell({ tiffin: 'again' }); } }, phone, look: (eye) => tell(eye ? { tiffin: 'look', on: true, ...eye } : { tiffin: 'look', on: false }), to: (i) => { if (Math.abs(i - at) === 1) key(i > at ? 1 : -1); else if (i !== at) loadThen(i, () => go(i)); } };
  // Where the person is, for the weather, once they have said so on the weather page: kept on this device, roughly.
  const [here, setHere] = useState<string | null>(() => localStorage.getItem(HERE));
  const locate = (): void => navigator.geolocation?.getCurrentPosition((p) => {
    const at = `${p.coords.latitude.toFixed(2)},${p.coords.longitude.toFixed(2)}`;
    localStorage.setItem(HERE, at); setHere(at);
  }, () => undefined, { maximumAge: 30 * 60_000, timeout: 15_000 });
  // The box the page keeps its controls in (safe.ts boxOf): the page runs under the whole screen, and the box is what the app
  // draws over it now, measured (the header, the rail, the foot, the tiffins; in focus the one button back). A page loads told the box of the mode it lands in (?tfsafe=); every later change goes by message, since a changed
  // address would load it again.
  /** Where a part of the stage is on it, with the stage at its whole size: the work set back is only seen smaller (setback.ts), one going up for the talk or the keys is only on its way, and nothing is measured by either. */
  const flat = (e: Element): Rect => {
    const r = e.getBoundingClientRect(), on = e.closest<HTMLElement>('.stage'), at = on?.getBoundingClientRect(), k = on && at && on.offsetWidth ? at.width / on.offsetWidth : 1;
    return { x: (r.x - (at?.x ?? 0)) / k, y: (r.y - (at?.y ?? 0)) / k, w: r.width / k, h: r.height / k };
  };
  const measure = (): Safe | null => {
    const el = stage.current;
    if (!el) return null;
    const insets = deviceInsets(), at = flat(el), face = el.closest('.face') ?? document, app = el.closest('.app') ?? document;
    const marks: Mark[] = [];
    const add = (e: Element | null, edge?: keyof Safe, air = 0): void => {
      if (!(e instanceof HTMLElement) || getComputedStyle(e).display === 'none') return;
      // Offsets, not the box on screen: a mark fading in or out (Focus's ⛶ grows from .8) is measured where it will stand.
      let x = 0, y = 0;
      for (let o: HTMLElement | null = e; o; o = o.offsetParent as HTMLElement | null) { x += o.offsetLeft; y += o.offsetTop; }
      const r = e.getBoundingClientRect(), w = e.offsetWidth || r.width, h = e.offsetHeight || r.height;
      marks.push({ x: (e.offsetParent ? x : r.x) - at.x, y: (e.offsetParent ? y : r.y) - at.y - air, w, h: h + air, ...(edge ? { edge } : {}) });
    };
    // In Focus the app's buttons stand in their row over the page, or at its sides (rowed.ts): none of them takes anything of it. A page that fills a wide screen without one has Pause at its foot.
    const whole = app instanceof Element && app.hasAttribute('data-whole'), row = app instanceof Element && app.hasAttribute('data-row') && !whole;
    if (focusRef.current && (row || whole || gameRef.current)) { /* A game is told of no mark at its foot: the app keeps off its controls (clearFoot), and is away while it is played. */ }
    else if (focusRef.current) add(app.querySelector('.focus-pause'), 'bottom', FOOT_AIR);
    else { app.querySelectorAll('.header > *').forEach((e) => add(e)); add(app.querySelector('.rail')); add(face.querySelector('.info')); add(face.querySelector('.tiffins')); }
    // Out of Focus the page stands below the header, clear of the device's top; in it the page has the whole screen.
    // What is laid right on the work (inplace.ts layOver): Stop, and who can see a work that just changed.
    const its = stage.current?.getBoundingClientRect(); if (its) marks.push(...laidIn(its));
    return boxOf(marks, at.w, at.h, focusRef.current ? clearOf(insets, row && app.hasAttribute('data-ends') ? 'ends' : row, lieNow(stage.current)) : { ...insets, top: 0 });
  };
  /** How far up ✕ and ⋯ stand over a game now, on this size of the screen. */
  const sides = useRef<{ of: string; up: number[] } | null>(null);
  /** The works, on this size of the screen, that were found to have something at the foot: one that comes and goes there does not make the line come and go. */
  const footFull = useRef('');
  /** The words as last told, for when what stands at the foot changes. */
  const wordsNow = useRef<{ of: string; at: unknown[] } | null>(null);
  useLayoutEffect(() => { if (focus && wordsNow.current?.of === current?.id) clearFoot(wordsNow.current!.at); }, [foot]);
  /** Focus's foot stands clear of the words of the page playing (safe.ts footUp), told as the frame has them. Where it stands unlifted is measured: a transform does not move an offset. */
  const clearFoot = (at: unknown[]): void => {
    const app = stage.current?.closest<HTMLElement>('.app'), frame = current ? frames.current[current.id] : null; if (!app || !frame) return;
    const o = flat(frame), words = wordsOf(at, o.x, o.y); keepsOff(words);
    const row = app.hasAttribute('data-row'), pause = app.querySelector<HTMLElement>('.focus-pause'), say = app.querySelector<HTMLElement>('.focus-say'), place = app.querySelector<HTMLElement>('.place'), tall = app.offsetHeight;
    if (!pause) return;
    // The line stands over Pause and goes where it goes: one mark to the page's words. In the row (rowed.ts) Pause and the pen are off the page, and the line has the foot alone.
    const line = app.querySelector<HTMLElement>('.focus-ask'), bar = line?.firstElementChild as HTMLElement | null | undefined;
    // The mark alone has room where the line would not: what was found of one is not said of the other.
    const its = `${current!.id} ${app.offsetWidth} ${tall} ${line ? 'line' : 'mark'}`;
    const left = (row ? [line] : [pause, line]).filter((e): e is HTMLElement => Boolean(e));
    const stand = (withLine: boolean): Rect[] => {
      const of = [row ? null : pause, withLine ? bar : null].flatMap((e) => (e ? [{ x: e.offsetLeft + (e === bar ? line!.offsetLeft : 0), y: e.offsetTop + (e === bar ? line!.offsetTop : 0), w: e.offsetWidth, h: e.offsetHeight }] : []));
      if (!of.length) return [];
      const x = Math.min(...of.map((m) => m.x)), y = Math.min(...of.map((m) => m.y));
      const one = { x, y, w: Math.max(...of.map((m) => m.x + m.w)) - x, h: Math.max(...of.map((m) => m.y + m.h)) - y };
      return say && !row ? [one, { x: say.offsetLeft, y: say.offsetTop, w: say.offsetWidth, h: say.offsetHeight }] : [one];
    };
    // Only where the page leaves the foot to it, or a last line that it can sit down under: never up among the page's words, nor on its buttons.
    let up = footAt(stand(true), words, tall);
    if (!app.hasAttribute('data-back')) { if (gameRef.current || !footFree(stand(true), words, tall)) footFull.current = its; onRoom?.(footFull.current === its ? null : current!.id); }
    const room = footFull.current !== its; if (!room) up = footAt(stand(false), words, tall);
    if (place) {
      // With the work's one line first; where that would lie on the page's words, its name alone (styles.css); not even so, or with no room for the line, it waits until the work is set back.
      const at = (): Rect => ({ x: place.offsetLeft, y: place.offsetTop, w: place.offsetWidth, h: place.offsetHeight }), lifted = (): number => ((up[0] ?? 0) < 0 ? up[0]! : footUp(at(), words));
      const fits = (): boolean => room && footClear([at()], [lifted()], words);
      place.removeAttribute('data-short'); if (!fits()) { place.setAttribute('data-short', ''); if (!fits()) place.setAttribute('data-short', 'none'); }
      place.style.setProperty('--foot-up', lifted() + 'px');
    }
    // Over a game the foot's marks go up their own sides, clear of its sticks and buttons, and never into its top edge.
    if (gameRef.current && !row) {
      const at = stand(false), was = sides.current?.of === its ? sides.current.up : [];
      up = sidesUp(at, words, Math.min(...at.map((m) => m.y)) - TOP_KEPT, was); sides.current = { of: its, up };
    }
    for (const e of left) e.style.setProperty('--foot-up', (up[0] ?? 0) + 'px');
    say?.style.setProperty('--foot-up', (up[1] ?? 0) + 'px');
    // The page says the colours under the two sides of the foot where they now stand (bridge.ts `foot`), and each takes its ink from them.
    const under = row ? [[44, tall - 52 - o.y]] : stand(false).map((m, i) => [m.x + m.w / 2 - o.x, m.y + m.h / 2 - up[i]! - o.y]);
    if (under.length === 1) under.push([app.offsetWidth - under[0]![0]! - 2 * o.x, under[0]![1]!]);
    if (!app.hasAttribute('data-back')) tell({ tiffin: 'foot', at: under });
    // What of the phone the page has is told in the top right corner, or under the page's own words there (PhoneAsk.tsx).
    const lit = app.querySelector<HTMLElement>('.phone-lit');
    if (lit) lit.style.setProperty('--lit-down', litDown({ x: lit.offsetLeft, y: lit.offsetTop, w: lit.offsetWidth + 44, h: lit.offsetHeight }, words) + 'px');
  };
  const [safe, setSafe] = useState<Safe | null>(null);
  const now = safe ? safeQuery(safe) : '';
  const reboxed = (): void => { const b = measure(); if (b) setSafe((o) => (o && safeQuery(o) === safeQuery(b) ? o : b)); };
  const laid = useSyncExternalStore(onTake, laidNow);
  useLayoutEffect(reboxed, [focus, size.w, size.h, at, pages.length, game, laid]);
  // Marks that move after a turn of the cube or a fade are measured again once they stand.
  useEffect(() => { const t = window.setTimeout(reboxed, 260); return () => clearTimeout(t); }, [focus, at]);
  const focusRef = useRef(focus); focusRef.current = focus;
  // Out of Focus the page is a card below the header (styles.css `.pages`); as Focus begins it grows from that place to the whole
  // screen, and as it ends it goes back into it (owner 12-19). The stage stands where it will stay at once; a transform from where
  // it stood plays the way between (an animation, so the Mine floor's own translate and transition are untouched).
  const card = useRef(0), was = useRef(focus);
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    if (!focus) card.current = el.offsetTop;
    if (was.current === focus) return;
    was.current = focus;
    const d = focus ? card.current : -card.current;
    if (d && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate?.([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.32, .72, 0, 1)' });
  }, [focus, size.w, size.h]);
  /** The address each loaded page was given when it was loaded, kept while it is: a page loads told the box of the mode it lands in. */
  const srcs = useRef<Record<string, string>>({});
  const withAt = (src: string, at: string | null | undefined): string => (at ? `${src}${src.includes('?') ? '&' : '?'}at=${at}` : src);
  // It stays as it is while a page is loaded; one loaded anew is asked for as it is now.
  const srcOf = (p: PageInfo): string => ((frames.current[p.id] && srcs.current[p.id]) || (srcs.current[p.id] = withAt(playSrc(p.id, p.key, now, versionOf(p)), p.id === 'weather' ? here : null)));
  // Read as it is told: what hears the pages' words was set before the box was measured.
  const box = useRef(safe); box.current = safe;
  const tellSafe = (w: Window | null | undefined): void => { if (box.current) w?.postMessage({ tiffin: 'safe', ...laidEdges(box.current, lieNow(document.querySelector('.player-stage'))) }, '*'); };
  useEffect(() => { for (const f of Object.values(frames.current)) tellSafe(f?.contentWindow); }, [now]);
  // The page in place, taken as Focus opens on it: drawn already, on stage, inside Focus, playing unless covered.
  useLayoutEffect(() => {
    const id = current?.id;
    if (!focus || !id || takenNow() === id || frames.current[id]) return;
    const el = offeredFor(id); if (!el) return;
    frames.current[id] = el; take(id, el); drewIn(id, el); bridgeAsk.current.delete(id); if (el.hasAttribute('data-drawn')) stoodIn(id, el);
    const w = el.contentWindow;
    // Let go before it is told it is inside: a page the card held resumes only while it is not inside (the bridge's hold).
    tellSafe(w); w?.postMessage({ tiffin: 'stage', on: true, turns: axis }, '*'); w?.postMessage({ tiffin: 'away', on: false }, '*'); w?.postMessage({ tiffin: 'pause', on: heldRef.current }, '*');
    w?.postMessage({ tiffin: 'inside', on: true, game: gameRef.current }, '*'); onFirst();
  }, [focus, current?.id]);
  /**
   * In Focus the page on stage holds the keyboard (owner 12-23: a game played with the arrow keys was turned to the next work).
   * It was the app's until the page was clicked, and stayed the app's where a game answers that click itself (preventDefault).
   * Kept from it only by a field or a button of the app's that the keyboard itself is on; `mine`: the person pressed the page.
   */
  const giveKeys = (mine = false): void => {
    const el = current ? frames.current[current.id] : undefined, on = document.activeElement;
    if (!focusRef.current || coveredRef.current || pausedRef.current || !el || on === el) return;
    // The line under the work keeps them once a card of it was pressed: they go along it.
    if (!mine && on && on !== document.body && !on.closest('.cube') && on.matches(':focus-visible')) return;
    el.focus({ preventScroll: true });
  };
  const giveRef = useRef(giveKeys); giveRef.current = giveKeys;
  /** The keys go back to the app from a page no longer on stage: it stays loaded in its card, and what it hands up is not heard. */
  const freeKeys = (el: Element | null | undefined): void => { if (el && document.activeElement === el) (el as HTMLElement).blur(); };
  // Given back once Focus is on another page and the turn away has settled, or closes: its pose here is taken off.
  const giveBack = (): void => {
    const id = takenNow(); if (!id) return;
    const el = frames.current[id];
    // Out of Focus it is a card's page again, and hears so: held it stops, and its guard over the press that leads in is set anew.
    if (el) { freeKeys(el); el.contentWindow?.postMessage({ tiffin: 'inside', on: false }, '*'); delete frames.current[id]; bridgeAsk.current.delete(id); for (const k of ['transform', 'transformOrigin', 'opacity', 'visibility', 'clipPath', 'zIndex'] as const) el.style[k] = ''; }
    takenLook.current = null; take(null);
  };
  useLayoutEffect(() => { const id = takenNow(); if (id && !(focus && (id === current?.id || id === pair))) giveBack(); }, [focus, current?.id, pair]);
  useEffect(() => giveBack, []);
  // The new version has drawn: it is shown over the old one, which goes once it is covered.
  const up = Boolean(current && drawn(stood, current.id, frames.current[current.id]));
  useEffect(() => { if (!up || !current) return; onUp?.(current.id); if (focus) frames.current[current.id]?.contentWindow?.postMessage({ tiffin: 'named', title: titleParts(current.written ?? current.title).name }, '*'); }, [up, current?.id, focus]);
  const came = Boolean(swap && drawn(stood, swap.id, frames.current[swap.id]));
  useEffect(() => { if (swap && swap.id !== current?.id) setSwap(null); }, [current?.id]);
  useEffect(() => { if (!swap) comes(false); }, [swap]);
  useEffect(() => () => comes(false), []);
  useLayoutEffect(() => () => { if (earlierOf.current) { delete srcs.current[earlierOf.current]; earlierOf.current = null; } }, [current?.id]);
  // As Focus begins, on each page it turns to, once it has drawn, and when what covered it is gone.
  useEffect(() => { giveKeys(); }, [focus, current?.id, up, covered, paused]);
  useEffect(() => {
    if (!focus) return;
    // A button of the rail or the place, the ⋯, or the work set back itself, pressed with a finger or a mouse gives the keys back; one the keyboard is on keeps them.
    const pressed = (e: MouseEvent): void => { if ((e.target as Element | null)?.closest?.('.rail, .place, .focus-more, .back-to')) window.setTimeout(() => giveRef.current()); };
    // Whatever else let go of them (a sheet, the curtain): the first key pressed on nothing gives them back.
    const typed = (e: KeyboardEvent): void => { if (e.target === document.body && !/^(Tab|Escape|\/)$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) giveRef.current(); };
    document.addEventListener('click', pressed); document.addEventListener('keydown', typed);
    return () => { document.removeEventListener('click', pressed); document.removeEventListener('keydown', typed); };
  }, [focus]);
  useEffect(() => {
    if (!swap || !came) return;
    const t = window.setTimeout(() => {
      // A card's frame under it goes back to its card. The stage keeps its place, with no coming in again (styles.css player-in).
      if (swap.card) { const s = stage.current?.closest<HTMLElement>('.player-stage'); if (s) s.style.animation = 'none'; swap.card.style.cssText = ''; takenLook.current = null; take(null); }
      letGo.current[swap.id] = Date.now(); setSwap(null); swap.done?.();
    }, SWAP_MS);
    return () => clearTimeout(t);
  }, [swap, came]);
  // Every render, the taken frame stands as its own frame here would: still, or sliding, posed or folded through a turn.
  useLayoutEffect(() => {
    const id = takenNow(), el = id ? frames.current[id] : undefined, look = takenLook.current;
    if (!el || !look) return;
    el.style.transform = String(look.transform ?? ''); el.style.transformOrigin = String(look.transformOrigin ?? ''); el.style.clipPath = String(look.clipPath ?? '');
    el.style.opacity = look.opacity === undefined ? '' : String(look.opacity); el.style.visibility = String(look.visibility ?? '');
  });

  useEffect(() => { if (flip && !coveredRef.current && timed.current) turnOver(); }, [flip]);
  /** In Focus a sweep in the app's own room goes on to the work beside this one, where there is one and it is not in its own hands alone. */
  const sweeps = !handed && (pages.length > 1 || Boolean(onBeyond));
  /** The page on stage claimed a touch (the bridge's 'touch', claimed): it keeps its drags, so the app keeps a thin edge on each side to turn it (#569). */
  const [hard, setHard] = useState(false);
  useEffect(() => { setHard(false); }, [current?.id, focus]);
  // The journal's voice (listen.ts) plays while its page is in Focus and uncovered; it pauses otherwise, and stops when
  // another page comes on stage. The page on stage hears where it is.
  const listenOf = useRef<string | null>(null);
  useEffect(() => { if (!focus || covered || paused) listen.pause(); }, [focus, covered, paused]);
  useEffect(() => { if (listenOf.current && listenOf.current !== current?.id) { listen.stop(); listenOf.current = null; } }, [current?.id]);
  useEffect(() => listen.subscribe(() => {
    const s = listen.current(), w = listenOf.current && listenOf.current === current?.id ? win() : null;
    w?.postMessage({ tiffin: 'listen', op: 'state', t: s.t, d: s.d, playing: s.playing, rate: s.rate, state: s.state }, '*');
  }), [current?.id]);
  // In focus the page keeps every drag, key, wheel and tap (the bridge's `inside`); the app's own listening for them is shut here too.
  useEffect(() => { tell({ tiffin: 'inside', on: focus, game }); }, [focus, at, game]);
  // Once the person moves on from a page, or leaves the app, what it held is what they saw: the next time, what came in
  // since is marked fresh for them (src/page/fresh.ts). Not when it comes on stage: it is still being served then.
  useEffect(() => {
    const id = current?.id, key = current?.key;
    if (!id?.startsWith('pg_')) return;
    const saw = (): void => { void fetch(askPath(id, 'seen', key), { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'x-tiffin': '1' } }).catch(() => undefined); };
    addEventListener('pagehide', saw);
    return () => { removeEventListener('pagehide', saw); saw(); };
  }, [current?.id]);
  // A page comes on stage from its start; the neighbours waiting beside it hold. What it asked on its way on is answered now,
  // and every page loaded hears whether it is on the stage (the bridge's tiffinOnStage).
  useEffect(() => {
    if (current) settleAsks(current.id, 'answer');
    for (const [id, f] of Object.entries(frames.current)) f?.contentWindow?.postMessage({ tiffin: 'stage', on: id === current?.id, turns: axis }, '*');
    backNow.current = false;
    timed.current = current ? backs.current.has(current.id) : false;
    if (line.current) line.current.style.transform = 'scaleX(0)';
    for (const p of pages) if (p.id !== current?.id) { freeKeys(frames.current[p.id]); frames.current[p.id]?.contentWindow?.postMessage({ tiffin: 'pause', on: true }, '*'); }
    // A page comes on from its start, but the page in place taken into Focus goes on from where it was.
    if (!current || takenNow() !== current.id) tell({ tiffin: 'seek', t: 0 });
  }, [at]);
  // On stage, the page is asked to say it drew; a frame that has not drawn by NUDGE_MS is moved half a pixel and back, so
  // the browser paints it with no tap (#513), and asked once more.
  useEffect(() => {
    const id = current?.id;
    if (!id) return;
    tell({ tiffin: 'shown' });
    let f = 0;
    const t = window.setTimeout(() => {
      const el = frames.current[id];
      if (!el || drawn(drewRef.current, id, el)) return;
      el.style.translate = '0 .5px';
      f = requestAnimationFrame(() => { f = requestAnimationFrame(() => { el.style.translate = ''; el.contentWindow?.postMessage({ tiffin: 'shown' }, '*'); }); });
    }, NUDGE_MS);
    return () => { clearTimeout(t); cancelAnimationFrame(f); };
  }, [current?.id]);
  // Covered by the curtain or a sheet: the page holds; uncovered, it goes on. (After the
  // seek above: a page let go on before it is back at its start would be judged stuck and sent to its end.)
  useEffect(() => { tell({ tiffin: 'pause', on: held }); }, [held, at]);
  useEffect(() => { tell({ tiffin: 'still', on: paused && !looked }); }, [paused, looked, at]);
  // The ground behind the page starts from the page's own colour; the bridge's tone refines it.
  useEffect(() => { if (current?.color) onTone?.(current.color); }, [current?.id]);

  /** A drag or a release, from the page's bridge: the leaf follows the finger, the stage goes sideways with it, or the page slides. */
  const gesture = (said: Said, edge = false): void => {
    if (focusRef.current && !edge) return;
    // A cancelled drag is put back, however far it went or how fast: it never turns (#570).
    let m: Said = said.cancel ? { ...said, v: 0, ...(typeof said.dx === 'number' ? { dx: 0 } : {}), ...(typeof said.dy === 'number' ? { dy: 0 } : {}) } : said;
    // The page a drag along the turn reaches for is loaded the moment it locks, so it is there under the finger.
    if (m.tiffin === 'drag') { const d = axis === 'y' ? m.dy : m.dx, to = typeof d === 'number' && d !== 0 ? pages[at + (d < 0 ? 1 : -1)] : undefined; if (to && pairRef.current !== to.id) pairWith(to.id); }
    // Mine's page full screen (stow.ts): right folds it into the gallery, left goes across to the Lounge, up and down turn.
    if (stowRef.current && (m.tiffin === 'drag' || m.tiffin === 'release') && (typeof m.dx === 'number' || typeof m.dy === 'number')) {
      const hand: Hand = { dx: m.dx, dy: m.dy, v: m.v };
      // A finger to the right goes back a take before it folds the page (takes.ts); the grip is kept to the end of the drag.
      if (m.tiffin === 'drag' && !grip.current) { const g0 = inPage({ drag: hand }); grip.current = g0 === 'stow' && railRef.current?.take?.(-1) ? 'across' : g0; }
      const g = grip.current ?? gripOf(hand);
      if (m.tiffin === 'release') grip.current = null;
      if (g === 'stow') { (m.tiffin === 'drag' ? stowRef.current.drag : stowRef.current.release)({ ...hand, dx: hand.dx === undefined ? undefined : Math.max(0, hand.dx) }); return; }
      // Going on to the Lounge: only leftward, as the rail has it (Mine's floor of pages is a face of the cube).
      if (g === 'across') { if (typeof m.dx === 'number') { const back = railRef.current?.take?.(-1) === true, dx = back ? m.dx : Math.min(-1, m.dx), v = back ? m.v : Math.min(0, m.v ?? 0); if (m.tiffin === 'drag') across.drag(dx); else across.release({ dx, v }); } return; }
      if (g !== 'turn') return;
      m = { ...m, dx: undefined };
    }
    // Its back showing, up and down bring the front back first; the page does not move under the finger.
    if (axis === 'y' && typeof m.dy === 'number' && (m.tiffin === 'drag' || m.tiffin === 'release')) {
      // A drag the page began before it said its back had already moved it: the release puts it back where it stands.
      if (backNow.current) { if (m.tiffin === 'release') { go(at); if (stepOf(axis, m, innerHeight)) turnOver(); } return; }
    }
    if (axis === 'y' && m.tiffin === 'drag' && typeof m.dx === 'number') {
      across.drag(m.dx);
    } else if (axis === 'y' && m.tiffin === 'release' && typeof m.dx === 'number') {
      across.release({ dx: m.dx, v: m.v });
    } else if (paper && m.tiffin === 'drag' && typeof (axis === 'y' ? m.dy : m.dx) === 'number') {
      // The corner follows the finger: up (or, in Focus, to the left) takes the page on stage over, down brings the one behind back (not on an opened page: stow.ts). At the last page the corner only lifts.
      const d = (axis === 'y' ? m.dy : m.dx)!, raw = Math.min(1, Math.abs(d) / ((axis === 'y' ? sizeRef.current.h : sizeRef.current.w) * REACH)), up = d < 0;
      const stage = pages[at], back = pages[at - 1];
      settling.current.clear();
      setLeaf({ ...(stage ? { [stage.id]: up ? (at === pages.length - 1 ? Math.min(raw, .1) : raw) : 0 } : {}), ...(back ? { [back.id]: up ? 1 : 1 - raw } : {}) });
    } else if (paper && m.tiffin === 'release' && typeof (axis === 'y' ? m.dy : m.dx) === 'number') {
      turn(stepOf(axis, m, axis === 'y' ? innerHeight : sizeRef.current.w) ?? 0, m.v);
    } else if (m.tiffin === 'drag') {
      const o = offsetOf(axis, m, at, pages.length);
      if (o !== null) { stir(); setSettle(false); setDrag(o); }
    } else if (m.tiffin === 'release') {
      const s = stepOf(axis, m, axis === 'y' ? innerHeight : w);
      if (s !== null) go(at + s);
    }
  };
  const gestureRef = useRef(gesture); gestureRef.current = gesture;
  /** Asks from the page a turn is bringing on, waiting for it to come on stage (at most ASK_WAIT). */
  const asks = useRef(new Map<string, Set<{ m: Said; to: Window; t: number }>>());
  const settleAsks = (id: string, how: 'answer' | 'LEFT'): void => {
    const q = asks.current.get(id);
    if (!q) return;
    asks.current.delete(id);
    for (const a of q) { clearTimeout(a.t); if (how === 'answer') void answer(id, a.m, a.to, keys.current[id]); else refuse(a.m, a.to, 'LEFT'); }
  };
  /** A drag the bridge began and then went quiet on (no move, no 'holding', no release) is put back after LOST_MS (#570). */
  const lost = useRef(0), along = useRef<'dx' | 'dy'>('dy'), movedAt = useRef(0);
  const watch = (m?: Said): void => {
    clearTimeout(lost.current); lost.current = 0;
    if (m && m.tiffin !== 'drag') return;
    if (m) { along.current = typeof m.dx === 'number' ? 'dx' : 'dy'; movedAt.current = performance.now(); }
    lost.current = window.setTimeout(() => { lost.current = 0; gestureRef.current({ tiffin: 'release', [along.current]: 0, v: 0, cancel: true }); }, LOST_MS);
  };
  useEffect(() => () => clearTimeout(lost.current), []);
  /** A drag under way is put back at once when a sheet covers the stage or the page is hidden (P0-4). */
  const putBack = (): void => { if (!lost.current) return; clearTimeout(lost.current); lost.current = 0; gestureRef.current({ tiffin: 'release', [along.current]: 0, v: 0, cancel: true }); };
  useEffect(() => { if (covered) putBack(); }, [covered]);
  // Not on the window's blur: a touch in the page's frame takes the focus from the app's window while the drag goes on.
  useEffect(() => {
    const away = (): void => { if (document.hidden) putBack(); };
    document.addEventListener('visibilitychange', away);
    return () => document.removeEventListener('visibilitychange', away);
  }, []);
  /** When each page last sent its own frame away and was put back (left.ts). */
  const leftLog = useRef(new Map<string, number[]>());
  /** Where each page last said it was: one that holds and says the same time again is not told twice. */
  const said = useRef(new WeakMap<MessageEventSource, number | undefined>());
  const moved = (who: MessageEventSource, t?: number): boolean => { const was = said.current.get(who), first = !said.current.has(who); said.current.set(who, t); return first || was !== t; };
  useEffect(() => {
    const on = (e: MessageEvent): void => {
      const m = e.data as Said;
      // A page that sent its own frame away (location.href) is put back on its own page (left.ts). Its message comes from
      // the window the frame had, which may no longer be the frame's: it is known by the page it names.
      if (m?.tiffin === 'left' && typeof m.page === 'string') {
        const f = Object.hasOwn(frames.current, m.page) ? frames.current[m.page] : undefined;
        // The version before, taken out by the app as the new one came in, says it left too: nothing is put back for it.
        if (f && e.source !== f.contentWindow && Date.now() - (letGo.current[m.page] ?? 0) < LET_GO_MS) return;
        if (f && srcs.current[m.page] && leftFrom(e.source, f, [...document.querySelectorAll('iframe')]) && backAgain(leftLog.current, m.page, Date.now())) { bridgeAsk.current.delete(m.page); f.src = srcs.current[m.page]!; }
        return;
      }
      if (!m || typeof m.tiffin !== 'string' || !e.source || !Object.values(frames.current).some((f) => f?.contentWindow === e.source)) return;
      // The bridge of a page's document names itself as it loads (src/play/bridge.client.js): kept, the first name only, for
      // the frame that sent it. An ask from the page's own script carries no such name and opens no sheet (below).
      if (m.tiffin === 'bridge') {
        const id = Object.keys(frames.current).find((k) => frames.current[k]?.contentWindow === e.source);
        if (id && typeof m.nonce === 'string' && /^[0-9a-f]{32}$/.test(m.nonce) && !bridgeAsk.current.has(id)) bridgeAsk.current.set(id, m.nonce);
        return;
      }
      // A page of these that tells its time while it should hold (a neighbour, or the page on stage while covered) has not
      // heard the hold: it was told before the page was there, or at `load`, which waits for its pictures while it plays.
      if (m.tiffin === 'time' && (e.source !== win() || heldRef.current) && moved(e.source, m.t)) (e.source as Window).postMessage({ tiffin: 'pause', on: true }, '*');
      if (m.tiffin === 'waiting') { const el = Object.values(frames.current).find((f) => f?.contentWindow === e.source); if (el) waits.current.add(el); return; }
      if (m.tiffin === 'settled' || m.tiffin === 'pictured') { const id = Object.keys(frames.current).find((k) => frames.current[k]?.contentWindow === e.source); if (id) stoodIn(id, frames.current[id]); return; }
      if (m.tiffin === 'tongue' && m.anew === true && current && turned.current && turned.current === frames.current[current.id] && e.source === win()) { turned.current = null; freshen(current.id, versionOf(current) ?? 0); return; }
      if (m.tiffin === 'ready') {
        const id = Object.keys(frames.current).find((k) => frames.current[k]?.contentWindow === e.source);
        // One turned to how it was written as it was loading had not heard it.
        if (id && tongueAsked() === null) turnIn(frames.current[id]);
        // Told it is in Focus as it draws, not only once loaded: a game still fetching heard its first presses as taps for the app's marks (12-23).
        if (id && focusRef.current && e.source === win()) { (e.source as Window).postMessage({ tiffin: 'inside', on: true, game: gameRef.current }, '*'); tellSafe(e.source as Window); (e.source as Window).postMessage({ tiffin: 'stage', on: true, turns: axis }, '*'); }
        if (id) { drewIn(id, frames.current[id]); if (e.source === win()) onFirst(); if (waiting.current?.id === id) waiting.current.run(); }
        return;
      }
      if (m.tiffin === 'lens') { if (focusRef.current && e.source === win() && current) onLens?.(current.id, lensOf(m as Record<string, unknown>)); return; }
      // The journal's page asks the app to play its voice: only the page on stage, in Focus, and only its own audio route.
      if (m.tiffin === 'listen') {
        if (e.source !== win() || !focusRef.current || coveredRef.current || pausedRef.current || !current) return;
        const b = (m.body && typeof m.body === 'object' ? m.body : {}) as { url?: unknown; title?: unknown; album?: unknown; artwork?: unknown; t?: unknown; rate?: unknown };
        if (m.op === 'load' && typeof b.url === 'string' && listen.load(b.url, { title: String(b.title ?? '').slice(0, 80), album: String(b.album ?? '').slice(0, 80), artwork: typeof b.artwork === 'string' ? b.artwork : undefined })) listenOf.current = current.id;
        if (listenOf.current !== current.id) return;
        if (m.op === 'play') void listen.play();
        else if (m.op === 'pause') listen.pause();
        else if (m.op === 'seek' && typeof b.t === 'number') listen.seek(b.t);
        else if (m.op === 'rate') listen.setRate(typeof b.rate === 'number' ? b.rate : listen.nextRate());
        return;
      }
      if (m.tiffin === 'play') { const id = Object.keys(frames.current).find((k) => frames.current[k]?.contentWindow === e.source); if (id) onPlay?.(id); return; }
      // Only a page that turns says its face; that one, on stage, turns on a tap (an animation that only plays has no back).
      if (m.tiffin === 'face') {
        const id = Object.keys(frames.current).find((k) => frames.current[k]?.contentWindow === e.source);
        if (id) { backs.current.add(id); onFace?.(id, m.back === true); }
        if (e.source !== win() || !id) return;
        backNow.current = m.back === true;
        // The face is kept for this tab (face.ts): a page that comes back on its front, left on its back, is turned once.
        const kept = sessionStorage.getItem(BACK), first = !timed.current;
        timed.current = true;
        if (turnBack(kept, id, m.back === true, first)) { turnOver(); return; }
        const now = keptBack(kept, id, m.back === true);
        if (now !== kept) { if (now) sessionStorage.setItem(BACK, now); else sessionStorage.removeItem(BACK); }
        // The front the person chose stays chosen across a reload (#499): told to stay, or turned to once.
        const front = sessionStorage.getItem(FRONT), stand = standFront(front, id, m.back === true, first);
        if (stand === 'turn') { turnOver(); return; }
        if (stand === 'stay') { tell({ tiffin: 'stay' }); return; }
        const was = chose.current; chose.current = false;
        const kf = keptFront(front, id, m.back === true, was);
        if (kf !== front) { if (kf) sessionStorage.setItem(FRONT, kf); else sessionStorage.removeItem(FRONT); }
        return;
      }
      // A wheel the page did not use turns the page once per gesture, as a key does (turning.ts wheeler). The page a turn is
      // leaving is part of the same gesture while it settles under the wheel, so what it hears counts too (#570: one page loaded).
      if (m.tiffin === 'wheel') { if (typeof m.dy === 'number' && axis === 'y' && !focusRef.current) { const s = wheel.current(m.dy, performance.now()); if (s) key(s); } return; }
      // An ask is answered for the page whose frame asked, never for the page on stage (#570 ③): on stage at once; a page a
      // turn is bringing on once it is there (at most ASK_WAIT); any other page off the stage at once, OFF_STAGE.
      if (m.tiffin === 'ask' && typeof m.n === 'number') {
        const id = Object.keys(frames.current).find((k) => frames.current[k]?.contentWindow === e.source);
        if (!id) return;
        // tiffin.ask() is not posted from the page's message: the app shows the exact words, and the person's one tap sends them.
        if (m.op === 'ask' && e.source === win()) {
          // The bridge's own ask, and no other: a message the page posted itself carries no name, or another, and is refused.
          if (typeof m.nonce !== 'string' || m.nonce !== bridgeAsk.current.get(id)) { refuse(m, e.source as Window, 'NO_GESTURE'); return; }
          // The bridge carries the work's ticket in the body it proposed (src/play/bridge.client.js: body.ticket), and an ask
          // posted with a ticket of its own at the top is read too (#1472 read only the top, so every UI send lost it).
          const b = m.body && typeof m.body === 'object' ? m.body as { ticket?: unknown } : null, ticket = b?.ticket ?? m.ticket;
          pageAskRef.current?.({ id, n: m.n, body: m.body, key: keys.current[id] ?? null, to: e.source as Window, ...(typeof ticket === 'string' ? { ticket } : {}) }); return;
        }
        if (e.source === win()) void answer(id, m, e.source as Window, keys.current[id]);
        else if (id === pairRef.current) { const q = { m, to: e.source as Window, t: window.setTimeout(() => { asks.current.get(id)?.delete(q); refuse(m, q.to, 'OFF_STAGE'); }, ASK_WAIT) }; asks.current.set(id, (asks.current.get(id) ?? new Set()).add(q)); }
        else refuse(m, e.source as Window, 'OFF_STAGE');
        return;
      }
      if (m.tiffin === 'live') {
        const id = Object.keys(frames.current).find((k) => frames.current[k]?.contentWindow === e.source);
        if (id?.startsWith('pg_')) lives.current?.want(id);
        return;
      }
      // Whether it still stands as it opened. A press the page kept no word of ('tap', a still one) moved nothing in it; any other did, or may have.
      if (e.source === win() && current) {
        const id = current.id, shifted = (): void => movedRef.current?.(id, true);
        if (m.tiffin === 'scrolled' || (m.tiffin === 'touch' && focusRef.current && m.claimed === true)) shifted();
        else if (m.tiffin === 'touch' && focusRef.current) { clearTimeout(pressed.current); pressed.current = window.setTimeout(shifted, STILL_MS); }
        else if (m.tiffin === 'tap') clearTimeout(pressed.current);
      }
      if (e.source !== win()) return;
      if (m.tiffin === 'touch') { lives.current?.touch(); giveRef.current(true); if (m.claimed === true && !focusRef.current) setHard(true); return; }
      if (m.tiffin === 'mouse') lives.current?.touch();
      if (m.tiffin === 'sensors') { sensors.heard(m); return; }
      if (m.tiffin === 'device') { phone.heard(m); return; }
      // The game on stage is being played: the app's marks go at once.
      if (m.tiffin === 'away') { if (focusRef.current && e.source === win()) awayRef.current?.(); return; }
      if (m.tiffin === 'hand') { if (focusRef.current && e.source === win()) handRef.current?.(m.on === true); return; }
      if (m.tiffin === 'tap') { if (focusRef.current && e.source === win()) tapRef.current?.(); return; }
      // State A is looked at, State B is played (docs/INTERACTION_SPEC.md §1, owner 12-19): a tap on the page leads in, a pull down from its top edge out.
      if (m.tiffin === 'words') { if (focusRef.current && e.source === win() && Array.isArray(m.at)) { wordsNow.current = { of: current?.id ?? '', at: m.at }; clearFoot(m.at); onNamed?.(m.named === true); } return; }
      if (m.tiffin === 'enter') { if (!focusRef.current && !coveredRef.current) inRef.current?.(); return; }
      if (m.tiffin === 'holding') { if (lost.current && keepsHolding(performance.now(), movedAt.current)) watch(); return; }
      if (m.tiffin === 'sound' || m.tiffin === 'ambience') { heardFromPage(m); return; }
      const w = innerWidth;
      if (focusRef.current && (m.tiffin === 'drag' || m.tiffin === 'release')) return;
      if (m.tiffin === 'tone' || m.tiffin === 'foot') { for (const [c, at] of m.tiffin === 'tone' ? [[m.c]] as const : [[m.c, 'foot'], [m.more, 'more']] as const) if (typeof c === 'string' && /^rgba?\([\d.,\s]+\)$/.test(c)) onTone?.(c, at); return; }
      if (m.tiffin === 'time' && m.d && m.d > 0 && line.current) {
        line.current.style.transform = `scaleX(${Math.min(1, (m.t ?? 0) / m.d)})`;
      }
      else if (m.tiffin === 'locate') { if (current?.id === 'weather') locate(); }
      // A tap on the page is the page's (owner 12-13): it turns over only by Turn over, and nothing pauses it but a sheet over it.
      else if (m.tiffin === 'drag' || m.tiffin === 'release') { watch(m); gestureRef.current(m); }
      // A key the page turn does not take (Ctrl or Cmd with left and right, for the line; Escape) goes on to the app, as if pressed outside the page.
      // Over the whole screen Escape is the work's, and two of them lead out (fullscreen.ts): no menu comes under it.
      else if (m.tiffin === 'key' && m.key === 'Escape' && document.fullscreenElement) return;
      else if (m.tiffin === 'key' && typeof m.key === 'string' && (m.key === 'Escape' || !pausedRef.current)) { if (!focusRef.current && !m.across && sideKey(m.key)) return; const s = focusRef.current || m.across ? 0 : keyStep(axis, m.key); if (s) key(s); else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: m.key, ctrlKey: m.across === true, bubbles: true, cancelable: true })); }
    };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, [at, pages, axis, paper]);
  // The live page on stage is asked for while the app is seen and nothing covers it (live.ts).
  useEffect(() => {
    const tell = (): void => lives.current?.show(current && !covered && !document.hidden ? { id: current.id, ...(current.key ? { key: current.key } : {}) } : null);
    tell();
    document.addEventListener('visibilitychange', tell);
    return () => { document.removeEventListener('visibilitychange', tell); lives.current?.show(null); };
  }, [current?.id, current?.key, covered]);

  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      if (covered || focusRef.current || !turnsPage(e)) return;
      if (sideKey(e.key)) return;
      const s = keyStep(axis, e.key);
      if (s) key(s);
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [at, pages, covered, axis, paper]);

  const { w, h } = size;
  const folds = paper;
  /** Focus goes along the line by the turn the person chose, from a sweep at the screen's edge; the cube only for a cube kept from before (turning.ts). */
  const cube = axis === 'x' && focus && played === 'cube';
  /** Focus's fade, posed as up and down are. */
  const posed = axis === 'y' || (focus && played === 'fade'), ext = axis === 'y' ? h : w;
  return <div className="pages" ref={stage} data-settle={settle ? '' : undefined} data-turn={axis === 'y' || focus ? played : undefined} data-cube={cube ? '' : undefined}
    style={axis === 'y' ? across.style : undefined}>
    {safe && pages.map((p, i) => {
      if (i !== at && p.id !== pair) return null;
      const s = folds ? leaf[p.id] ?? (i < at ? 1 : 0) : 0;
      const f = folds && s > 0 ? foldOf(w, h, s) : null;
      const z = i < at ? 12 : i === at ? 6 : 1;
      const lit = f && s < 1 ? { cast: rampOf(w, h, f.m, f.n), flap: rampOf(w, h, f.m, [-f.n[0], -f.n[1]]) } : null;
      // Up and down, every turn is a pose of the page at its place, the finger's drag included (turning.ts); sideways tabs slide.
      const pose = posed && !folds ? poseOf(played, i - at + drag / (ext || 1), h, rest) : null;
      const side = cube ? sideOf(still.current ? i - at : i - at + drag / (w || 1), w, still.current) : null;
      const look: CSSProperties = folds ? { zIndex: z, clipPath: f ? clipOf(f.visible) : undefined, background: p.color || undefined }
            : pose ? { transform: pose.transform, opacity: pose.opacity, visibility: pose.opacity ? undefined : 'hidden', zIndex: layerOf(i - at), pointerEvents: i === at ? undefined : 'none', background: p.color || undefined }
            : side ? { transform: side.transform, transformOrigin: side.origin, visibility: side.hidden ? 'hidden' : undefined, pointerEvents: i === at ? undefined : 'none', background: p.color || undefined }
            : { transform: `translate${axis.toUpperCase()}(calc(${(i - at) * 100}% + ${drag}px))`, background: p.color || undefined };
      if (holds(p.id)) takenLook.current = look;
      return <Fragment key={p.id}>
        {swap?.id === p.id && swap.was && <iframe key={swap.was.n} src={swap.was.src} title="" sandbox="allow-scripts allow-pointer-lock" tabIndex={-1} aria-hidden="true" style={{ ...look, pointerEvents: 'none' }} />}
        {holds(p.id) && swap?.id !== p.id ? null : <iframe key={turns.current[p.id] ?? 0} data-coming={swap?.id === p.id ? (came ? 'in' : '') : undefined} ref={frameOf(p.id)} src={srcOf(p)} title={p.title} name={frameName(p.id)}
          sandbox="allow-scripts allow-pointer-lock" allow="autoplay; fullscreen" tabIndex={i === at && !covered && !paused ? 0 : -1} aria-hidden={i !== at || covered || paused}
          // A page that comes in covered is held from its first frame, like a neighbour: the hold told before it loaded was not heard.
          onLoad={(e) => { if (p.id === current?.id) hear(e.currentTarget, true); movedRef.current?.(p.id, false); tellSafe(e.currentTarget.contentWindow); e.currentTarget.contentWindow?.postMessage({ tiffin: 'stage', on: p.id === current?.id, turns: axis }, '*'); if (focusRef.current && p.id === current?.id) e.currentTarget.contentWindow?.postMessage({ tiffin: 'inside', on: true, game: gameRef.current }, '*'); if (p.id === current?.id) onFirst(); const el = e.currentTarget; window.setTimeout(() => drewIn(p.id, el), 1500); standsBy(() => waits.current.has(el), () => stoodIn(p.id, el)); if (p.id !== current?.id || coveredRef.current) e.currentTarget.contentWindow?.postMessage({ tiffin: 'pause', on: true }, '*'); }}
          style={look} />}
        {pose && played === 'cube' && <div className="dim" aria-hidden="true" style={{ transform: pose.transform, opacity: pose.dim, zIndex: layerOf(i - at) }} />}
        {f && lit && <>
          <div className="cast" aria-hidden="true" style={{ zIndex: z - 1, clipPath: clipOf(f.revealed), opacity: Math.sin(Math.PI * s) ** .6, background: `linear-gradient(${lit.cast.deg}deg, rgba(0,0,0,.6) ${lit.cast.from}px, rgba(0,0,0,.22) ${lit.cast.from + 60}px, rgba(0,0,0,0) ${lit.cast.from + 220}px)` }} />
          {/* The folded part lifts off the page with its own soft shadow; its back is the page's own colour, dimmed, with a light crease. */}
          <div className="lift" aria-hidden="true" style={{ zIndex: z + 1 }}>
            <div className="flap" style={{ clipPath: clipOf(f.flap), background: `linear-gradient(${lit.flap.deg}deg, rgba(255,250,240,.2) ${lit.flap.from}px, rgba(14,12,10,.5) ${lit.flap.from + 3}px, rgba(14,12,10,.74) ${lit.flap.from + 140}px, rgba(14,12,10,.6) ${lit.flap.from + 420}px), ${p.color || 'var(--leaf)'}` }} />
          </div>
        </>}
      </Fragment>;
    })}
    {(focus ? sweeps : hard) && !covered && (['left', 'right'] as const).map((side) => <Edge key={side} side={side} onHand={(m) => gestureRef.current(m, true)} />)}
    {focus && !covered && <Edge side="top" onHand={(m) => { if (sweeps && typeof m.dx === 'number') gestureRef.current(m, true); }} onDown={() => { if (!document.body.hasAttribute('data-player-open')) outRef.current?.(); }} />}
    {safe && [pages[at - 1], pages[at + 1]].map((p) => p && p.id !== pair && <link key={p.id} rel="prefetch" href={playSrc(p.id, undefined, now, versionOf(p))} />)}
    {current && <div className="wait" aria-hidden="true" data-bare={current.cover ? undefined : ''} data-shot={isShot(current.cover) ? '' : undefined} data-gone={swap?.id === current.id || drawn(stood, current.id, frames.current[current.id]) ? '' : undefined} style={waitStyle(current)} />}
    {current && <span key={`way-${current.id}`} className="still-on" data-bare={current.cover ? undefined : ''} data-shot={isShot(current.cover) ? '' : undefined} data-gone={swap?.id === current.id || up ? '' : undefined} aria-hidden="true"><Passing on={groundUnder(current)} /></span>}
    <div className="line" ref={line} />
  </div>;
}

/**
 * A thin edge of the stage the app keeps over a page that claims its drags (#569): the same drag and release the bridge
 * would tell, from the same lock (swipe.ts sweeper), into the same turn. In Focus every touch on the page is the page's, its edges
 * too: the app is swept in its own room, the row over the page (`top`: across it to the next or previous work, down out of Focus) or, where there is none, beside it.
 */
function Edge({ side, onHand, onDown }: { side: 'left' | 'right' | 'top'; onHand: (m: Said) => void; onDown?: () => void }): JSX.Element {
  const sweep = useRef(sweeper()), told = useRef(onHand), downs = useRef(onDown), el = useRef<HTMLDivElement>(null); told.current = onHand; downs.current = onDown;
  /** Taken away unreleased (the system took the pointer, or a sheet came over the stage and the edge went): the turn goes back where it began. */
  const lost = (): void => { const d = sweep.current.cancel(); if (d) told.current({ tiffin: 'release', ...d }); };
  useEffect(() => lost, []);
  const moves = (e: { clientX: number; clientY: number; timeStamp: number }): boolean => { const d = sweep.current.move(e.clientX, e.clientY, e.timeStamp); if (d) told.current({ tiffin: 'drag', ...d }); return d !== null; };
  const ends = (e: { timeStamp: number }): void => { const d = sweep.current.end(e.timeStamp); if (d) told.current({ tiffin: 'release', ...d }); if (d?.dy !== undefined && d.dy > innerHeight / 4) downs.current?.(); };
  // The row is swept from anywhere in it, from one of its buttons too: that is then no press of it. One that goes along Sound sets how loud it is (Sound.tsx `takes`).
  useEffect(() => {
    const app = el.current?.closest<HTMLElement>('.app'); if (side !== 'top' || !app) return;
    let off = (): void => undefined;
    const down = (e: PointerEvent): void => {
      if (!e.isPrimary || e.button !== 0 || !app.hasAttribute('data-row') || !(e.target as Element).closest('.held, .focus-say')) return;
      let swept = false, mine = false; off(); sweep.current.start(e.clientX, e.clientY, e.timeStamp);
      const quiet = (c: Event): void => { c.preventDefault(); c.stopPropagation(); }, on = (m: PointerEvent): void => {
        if (m.pointerId !== e.pointerId) return;
        if (!mine) { const l = levels(e.target as Element, m.clientX - e.clientX, m.clientY - e.clientY); if (l === null) return; if (l) { off(); lost(); return; } mine = true; }
        if (moves(m)) swept = true;
      };
      const up = (m: PointerEvent): void => { if (m.pointerId !== e.pointerId) return; off(); if (m.type === 'pointercancel') { lost(); return; } if (swept) { app.addEventListener('click', quiet, { capture: true, once: true }); setTimeout(() => app.removeEventListener('click', quiet, true)); } ends(m); };
      addEventListener('pointermove', on); addEventListener('pointerup', up); addEventListener('pointercancel', up);
      off = () => { removeEventListener('pointermove', on); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    };
    app.addEventListener('pointerdown', down, true);
    return () => { app.removeEventListener('pointerdown', down, true); off(); };
  }, []);
  return <div ref={el} className="edge" data-side={side} aria-hidden="true"
    onPointerDown={(e) => { if (!e.isPrimary || e.button !== 0) return; e.currentTarget.setPointerCapture?.(e.pointerId); sweep.current.start(e.clientX, e.clientY, e.timeStamp); }}
    onPointerMove={moves} onPointerUp={ends}
    onPointerCancel={lost} onLostPointerCapture={lost} />;
}
