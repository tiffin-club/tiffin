import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type JSX } from 'react';
import { api, type PageInfo } from './api.js';
import { Staged } from './Leaves.js';
import { AFTER, BEHIND, bareNow, bares, GIVES_WAY_MS, HEAVY, isComing, laidIn, laidNow, liveOf, mayLoad, offer, onRead, onTake, onWeighed, playSrc, reachOf, restNow, roomNow, takenFrame, tongueAsked, turnIn, turnsWhereItStands, versionOf, wantedNow, wants, WARM_MS, weighs, withdraw } from './inplace.js';
import { boxOf, type Safe, safeQuery } from './safe.js';
import { Deck } from './Deck.js';
import { endLent, holds, lentAt, lentFrame, lentNow, lentStands, onLent } from './lent.js';
import { atRest, frameName, isBehind } from './kept.js';
import { FADES_MS, hear, unheard } from './sound/heard.js';
import { aloneNow, LEFT_MS, movingNow, onAlone, onceStill, pins, small } from './moving.js';
import { APP_STARTS_MS, besideWhen, keepStart, onceCalm, startHere, startOf, timed } from './starts.js';
import { deviceInsets, lieNow } from './stage.js';
import { atEnds, clearOf, isRowed } from './rowed.js';
import { laidEdges } from './gestures.js';

const WIDE = '(min-width: 720px)';
const onWide = (f: () => void): (() => void) => { const m = matchMedia(WIDE); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };

/** Where each card near the screen stands, as it says itself (`onNear`), and how far from the screen one may begin to load: a work loads once all nearer ones stand (inplace.ts mayLoad). */
export function useNear(): [number, (card: unknown, at: { staged: number; stands: boolean } | null) => void] {
  const near = useRef(new Map<unknown, { staged: number; stands: boolean }>()), [upTo, setUpTo] = useState(0);
  return [upTo, useCallback((card, at) => { if (at) near.current.set(card, at); else near.current.delete(card); setUpTo(mayLoad(near.current.values())); }, [])];
}

/**
 * A Lounge card's page, in place (M1, inplace.ts): under the card's name and over its poster, untouchable (the card keeps
 * every press: a tap its rail, a slow press Focus), heard as the one on screen (sound/heard.ts), shown once its first frame is drawn. Held
 * while it waits as the next one, or while something covers the Lounge; gone, poster only, once it is far. Its asks for data
 * are refused as off stage, as a neighbour's are in Focus (Pages.tsx). Once it has played on screen it is offered to Focus,
 * which takes this same frame over (inplace.ts `take`): then Focus answers it, and it goes on where it was.
 */
/** The reel's place for a work whose frame the grid's card lends (lent.ts): it says how far it is, and the frame is laid here. */
export function Hole({ p, onNear, onStage }: { p: PageInfo; onNear?: (card: unknown, at: { staged: number; stands: boolean } | null) => void; onStage?: (id: string) => void }): JSX.Element {
  const staged = useContext(Staged), card = useRef({}), el = useRef<HTMLElement>(null), stands = useSyncExternalStore(onLent, () => lentNow()?.stands ?? true);
  // As the frame is when it is lent; from then on follow() keeps it so (lent.ts).
  const [drawn] = useState(() => lentFrame()?.hasAttribute('data-drawn') ?? false);
  useEffect(() => { if (staged === 0) onStage?.(p.id); }, [staged, p.id]);
  useEffect(() => { onNear?.(card.current, { staged, stands }); lentAt(staged); }, [staged, stands, onNear]);
  useLayoutEffect(() => { holds(el.current); return () => { holds(null); lentAt(2); }; }, []);
  useEffect(() => () => onNear?.(card.current, null), [onNear]);
  return <i ref={el} className="card-live card-hole" data-drawn={drawn ? '' : undefined} aria-hidden="true" />;
}

/** What the device takes of a work's edges once it has the whole screen: told from its first frame in the card, so that it is not laid out anew there. */
const edgesOf = (f: Element | null): Safe => clearOf(deviceInsets(), atEnds(innerWidth, innerHeight, { lie: lieNow(f) }) ? 'ends' : isRowed(innerWidth, innerHeight, { lie: lieNow(f) }), lieNow(f));

export function InPlace({ p, quiet, upTo = 2, onNear, onStage, onTone, onFace, slides = false, lends = false, voice = false }: { /** A place of the Lounge: the one on screen is heard (sound/heard.ts). */ voice?: boolean; /** Its frame is in the reel now (lent.ts). */ lends?: boolean; /** It may stand as slides here (Deck.tsx). */ slides?: boolean; /** It has a front and a back, and which it shows (the bridge's 'face'). */ onFace?: (id: string, back: boolean) => void; /** Over the whole screen (Reel.tsx): the colour at its top, as it says it. */ onTone?: (c: string) => void; p: PageInfo; quiet: boolean; /** This work is the one on stage: the comments beside it are its own (App.tsx). */ onStage?: (id: string) => void; /** How far from the screen a page may begin to load (inplace.ts mayLoad). */ upTo?: number; /** How far this card is and whether it stands, or has nothing to load; null once it is gone. */ onNear?: (card: unknown, at: { staged: number; stands: boolean } | null) => void }): JSX.Element | null {
  const staged = useContext(Staged);
  useEffect(() => { if (staged === 0) onStage?.(p.id); }, [staged, p.id]);
  const still = useRef(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const wide = useSyncExternalStore(onWide, () => matchMedia(WIDE).matches), alone = useSyncExternalStore(onAlone, aloneNow), [left, setLeft] = useState(false);
  useEffect(() => { setLeft(false); if (!quiet || staged === 0 || !small()) return; const t = window.setTimeout(() => setLeft(true), LEFT_MS); return () => clearTimeout(t); }, [quiet, staged === 0]);
  // Its files are in and its own loader is gone (the bridge's 'settled'): the next may load then. It comes in over its poster then too, or as soon as
  // its own picture is on its screen (the bridge's 'pictured'), whatever is still on its way.
  const [stood, setStood] = useState(false), [pictured, setPictured] = useState(false), there = stood || pictured;
  // On a phone a work starts on the thread the hand is answered on (starts.ts): one that holds it long starts only once it is on the screen and the
  // turn is over, one nobody has timed once the hand has rested, and the one just turned from is kept, so the way back starts nothing.
  const phone = useRef(small()).current, when = phone ? besideWhen(startOf(p)) : 'still', begun = useRef(false), [calm, setCalm] = useState(false);
  const reach = !phone ? reachOf(wide) : begun.current ? BEHIND : when === 'still' ? AFTER : 1;
  // A page that has begun to load goes on, whatever comes on screen: only one not begun waits. A heavy one loads on the
  // screen or as the very next, once the work there stands: turned past before it stood, it gives the line to the work that came.
  const heavy = (p.bytes ?? 0) > HEAVY, room = useSyncExternalStore(onWeighed, roomNow), wanted = useSyncExternalStore(onWeighed, wantedNow), alongside = !useSyncExternalStore(onWeighed, bareNow);
  // The heavy one behind gives its place to a heavy next one, unless it was in the hand: what was done in it stays.
  const handled = useRef(false), gives = heavy && staged === BEHIND && wanted && !handled.current;
  const may = gives ? null : liveOf(staged, quiet, still.current, alone || (left && quiet) ? 0 : reach), waits = staged > 0 && ((heavy && !(staged === 1 && (begun.current || (room && alongside)))) || when === 'never');
  // One beside the screen begins only while the app is still: a page put in as a turn settles or a work opens stops it on a phone (moving.ts).
  const next = Boolean(may) && !waits && staged > 0 && staged <= upTo && !begun.current, comes = phone && when !== 'still' && staged === 0 && Boolean(may) && !quiet && !begun.current, [, goOn] = useState(0);
  useEffect(() => (next || comes) && movingNow() ? onceStill(() => goOn((n) => n + 1)) : undefined, [next, comes]);
  useEffect(() => { if (!next || when !== 'calm') return; const off = onceCalm(() => setCalm(true)); return () => { off(); setCalm(false); }; }, [next, when]);
  // Covered before it began (a link's work plays over the Lounge), it does not: loaded unseen, it took the phone's net and thread from the work in the hand.
  const goes = may && (begun.current || !quiet) && (waits ? stood : begun.current || (staged <= upTo && !((next || comes) && movingNow()) && !(next && when === 'calm' && !calm))) ? may : null;
  // One that was heard is let go only once its sound has gone (src/play/sound.ts): taken away as it sounds, it would be cut.
  const was = useRef(false), [ends, setEnds] = useState(false), run = goes ?? (was.current && voice && !ends ? 'held' : null);
  useEffect(() => { if (goes) { was.current = goes === 'live'; setEnds(false); return; } if (!was.current) return; const t = window.setTimeout(() => { was.current = false; setEnds(true); }, FADES_MS); return () => clearTimeout(t); }, [goes]);
  useEffect(() => { begun.current = run !== null; weighs(begun, heavy && run !== null); }, [run, heavy]);
  useEffect(() => wants(begun, heavy && staged === 1 && upTo >= 1 && !room && alongside && !run && Boolean(may) && !quiet && when !== 'never'), [heavy, staged, upTo, room, alongside, run, may, quiet, when]);
  useEffect(() => bares(begun, staged === 0 && run !== null && !there), [staged, run, there]);
  useEffect(() => () => { weighs(begun, false); wants(begun, false); bares(begun, false); }, []);
  const frame = useRef<HTMLIFrameElement>(null);
  // Turned far from: the frame goes, and the reel's leaf for it loads its own if it is come back to.
  useEffect(() => { if (lends && !run) endLent(); }, [lends, run]);
  const [drawn, setDrawn] = useState(false), [top, setTop] = useState<string | null>(null);
  // From the work's own colour, until the page says what it is at the top.
  useEffect(() => { if (staged === 0 && !quiet) onTone?.(top ?? p.color); }, [staged, quiet, top]);
  // Loaded, and saying nothing for a while (it failed, or it is no page): it holds back no other.
  const [gaveWay, setGaveWay] = useState(false), [loaded, setLoaded] = useState(false);
  useEffect(() => { if (!run) { setLoaded(false); setGaveWay(false); } else if (loaded && !stood) { const t = window.setTimeout(() => setGaveWay(true), GIVES_WAY_MS); return () => clearTimeout(t); } }, [run, loaded, stood]);
  const card = useRef({}), done = stood || gaveWay || !may || (waits && !run);
  useEffect(() => { onNear?.(card.current, { staged, stands: done }); }, [staged, done, onNear]);
  useEffect(() => () => onNear?.(card.current, null), [onNear]);
  useEffect(() => { if (lends) lentStands(done); }, [lends, done]);
  // Once it has played on screen it stays shown while held (covered), paused on the frame it was at.
  const [shown, setShown] = useState(false);
  // A neighbour never played yet runs unseen for WARM_MS once it says it drew, then is paused and shown: it comes in under the
  // finger as it stands on this stage, never as its cover, a phone's picture that changed shape on arrival (owner 12-23).
  const [warm, setWarm] = useState(false);
  useEffect(() => { if (!run) { setDrawn(false); setStood(false); setPictured(false); setShown(false); setWarm(false); } else if (there && run === 'live') setShown(true); }, [run, there]);
  useEffect(() => { if (!run || !stood || warm || quiet) return; const t = window.setTimeout(() => setWarm(true), WARM_MS); return () => clearTimeout(t); }, [run, stood, warm, quiet]);
  const rests = useSyncExternalStore(onTake, restNow), stands = run === 'held' ? quiet || shown || warm : run === 'live' && rests;
  // Taken into Focus (Pages.tsx): Focus pauses and answers it then; given back, it is held or plays as the card is.
  const held = useSyncExternalStore(onTake, takenFrame), mine = held !== null && held === frame.current;
  if (mine) handled.current = true;
  // The tongue it is asked for in. One that plays in it is turned where it stands, and is loaded anew only as it asks for it; of
  // the others, one Focus holds stays as it is until it is given back, and any behind Focus until the work there has changed.
  const asked = useSyncExternalStore(onRead, tongueAsked), coming = useSyncExternalStore(onTake, isComing), hl = useRef(asked), anew = useRef(false), [, draw] = useState(0);
  if (!mine && !coming && (anew.current || !frame.current || !turnsWhereItStands(frame.current.src, asked))) { hl.current = asked; anew.current = false; }
  useEffect(() => { turnIn(frame.current); }, [asked]);
  // The page changed under its card (the kept Lounge gave way to the feed's, opened.ts), or is asked for in another tongue: a new address loads, not yet drawn.
  // Played in another frame meanwhile, and something kept there (kept.ts): back in sight it is loaded anew, with what was kept.
  const [anewer, setAnewer] = useState(0);
  useEffect(() => { if (run && !quiet && !mine && isBehind(frame.current)) setAnewer((n) => n + 1); }, [run, quiet, mine]);
  const version = `${versionOf(p) ?? 0} ${hl.current ?? ''} ${anewer}`;
  // How long it holds the thread as it starts, timed on a phone from the frame put in until a moment after it stands, and told where it was not known here.
  const clock = useRef<(() => number | null) | null>(null), starts = phone && run !== null;
  useEffect(() => { if (!starts || performance.now() < APP_STARTS_MS) return; clock.current = timed(); return () => { clock.current?.(); clock.current = null; }; }, [starts, version]);
  useEffect(() => {
    if (!stood || !clock.current) return;
    const t = window.setTimeout(() => { const ms = clock.current?.() ?? null, knew = startHere(p) !== undefined; clock.current = null; if (ms === null) return; keepStart(p, ms); if (!knew) api.started(p.id, ms, p.key); }, WARM_MS);
    return () => clearTimeout(t);
  }, [stood]);
  // In the reel, whose place grows and shrinks around it.
  useLayoutEffect(() => { const f = frame.current; return f && !mine && !lends && !(slides && p.slides) && run === 'held' && staged > 0 && f.closest('.leaf') ? pins(f) : undefined; }, [run, staged > 0, mine, lends, version]);
  useEffect(() => atRest(frame.current, !mine && run !== 'live'), [run, mine, version]);
  useEffect(() => () => { setDrawn(false); setStood(false); setPictured(false); setShown(false); setWarm(false); setLoaded(false); setGaveWay(false); }, [version]);
  useEffect(() => { const f = run && (shown || (drawn && run === 'live') || mine) ? frame.current : null; if (!f) return; offer(p.id, f); return () => withdraw(p.id, f); }, [p.id, run, shown, drawn, mine]);
  // Off the stage it makes no sound from the start, and stands once it has drawn (the bridge's 'away' and 'pause').
  const hold = (f: HTMLIFrameElement | null): void => { for (const m of [{ tiffin: 'away', on: run !== 'live' }, { tiffin: 'pause', on: stands, sings: run === 'live' }]) f?.contentWindow?.postMessage(m, '*'); };
  // Read as the effect runs, not as the card was drawn: Focus takes the frame in its layout effect, in the same commit that
  // quiets this card, and a pause sent after that would hold the page Focus just set playing.
  useEffect(() => { if (takenFrame() !== frame.current) hold(frame.current); }, [run, mine, stands]);
  useEffect(() => {
    if (!run) return;
    const on = (e: MessageEvent): void => {
      const w = frame.current?.contentWindow, m = e.data as { tiffin?: unknown; n?: unknown; c?: unknown };
      if (!w || e.source !== w || !m || typeof m.tiffin !== 'string') return;
      // One turned as it was loading had not heard it.
      // It draws before it has loaded, and hears nothing said before it was there.
      if (m.tiffin === 'here') { if (takenFrame() !== frame.current) hold(frame.current); if (movingNow()) w.postMessage({ tiffin: 'ease', on: true }, '*'); }
      else if (m.tiffin === 'ready') { setDrawn(true); if (tongueAsked() !== hl.current) turnIn(frame.current); }
      else if (m.tiffin === 'tongue' && (m as { anew?: unknown }).anew === true) { anew.current = true; draw((n) => n + 1); }
      else if (m.tiffin === 'settled') setStood(true);
      else if (m.tiffin === 'pictured') setPictured(true);
      else if (m.tiffin === 'face') onFace?.(p.id, (m as { back?: unknown }).back === true);
      else if (m.tiffin === 'tone' && typeof m.c === 'string') setTop(m.c);
      else if (m.tiffin === 'ask' && takenFrame() !== frame.current && typeof m.n === 'number') w.postMessage({ tiffin: 'answer', n: m.n, ok: false, body: { error: 'OFF_STAGE' } }, '*');
    };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, [run, p.id, staged]);
  // Little of the app's lies over the card: the page keeps clear of the device's own edges, and of what is laid right on it (inplace.ts layOver), from its first frame
  // (?tfsafe=), and is told them again back from Focus (which told it its own marks, Pages.tsx) and when the screen turns.
  const [box] = useState(() => safeQuery(edgesOf(null))), laid = useSyncExternalStore(onTake, laidNow);
  useEffect(() => {
    const f = frame.current;
    if (staged !== 0 || !shown || mine || !f) return;
    const clear = (): Safe => { const r = (lends ? f : f.parentElement ?? f).getBoundingClientRect(); return boxOf(laidIn(r), r.width, r.height, edgesOf(f)); };
    const tell = (): void => { if (takenFrame() !== f) f.contentWindow?.postMessage({ tiffin: 'safe', ...(slides && p.slides ? { top: 0, right: 0, bottom: 0, left: 0 } : laidEdges(clear(), lieNow(f))) }, '*'); };
    tell();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(tell) : null;
    if (f.parentElement) ro?.observe(f.parentElement); ro?.observe(f);
    return () => ro?.disconnect();
  }, [staged, shown, mine, quiet, laid, lends]);
  useEffect(() => { const f = frame.current; if (!voice || mine || run !== 'live' || !f) return; hear(f); return () => unheard(f); }, [voice, mine, run, version]);
  if (!run) return null;
  // A new version is a new frame. An address changed in place is a step in the browser's own history, and the step back that
  // leaves Focus undid it: the card said the new version and showed the one before (12-22).
  const s = slides && p.slides, src = playSrc(p.id, p.key, s ? undefined : box, versionOf(p), undefined, hl.current);
  const page = (at: string): JSX.Element => <iframe key={version} ref={frame} name={frameName(p.id)} className="card-live" data-lent={lends ? staged : undefined} src={at} title={mine ? p.title : ''} aria-hidden={mine ? undefined : 'true'} tabIndex={mine ? 0 : -1} sandbox="allow-scripts allow-pointer-lock" allow="autoplay; fullscreen" loading="eager"
    data-drawn={there && (run === 'live' || shown || mine) ? '' : undefined} data-focus={mine ? '' : undefined} onLoad={(e) => { setLoaded(true); if (voice && !mine && run === 'live') hear(e.currentTarget, true); if (takenFrame() !== e.currentTarget) hold(e.currentTarget); }} />;
  return s ? <Deck p={p} s={s} staged={staged} quiet={quiet && !mine} frame={frame} src={src} lit={stood} taken={mine}>{page}</Deck> : page(src);
}
