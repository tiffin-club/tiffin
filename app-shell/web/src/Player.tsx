import { useEffect, useLayoutEffect, useRef, useState, type JSX, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { outOf, playerSrc, playtimeOf, type Media } from './out.js';
import { backCloses, OUT } from './opener.js';
import { cornerOf, DOUBLE_MS, footShrinks, isDouble, thrownOff, type Corner } from './mini.js';

/*
 * Links out of a page (ported from Campsite next/web/src/Outlink.tsx, as its PRs #96–#353 left it). A page runs
 * sandboxed with no popups, so its bridge asks the app: postMessage({tiffin:'open', url}), only for a person's tap.
 *   - A YouTube video, a playlist, Spotify, Apple Music and SoundCloud play in the app's own player curtain. It comes down from the
 *     top, full width with no bezel and no grip, and the whole app steps down under it, still in use. It plays at once:
 *     the person tapped to watch, so the frame is there at the tap, not after asking whether it may play elsewhere. It
 *     keeps playing from page to page. A pull up on it (or Escape, or the system's back) shrinks it to a small window that
 *     floats over the app and goes on playing (owner 2026-12-20: "유튜브 앱인앱"); the window goes to whichever corner it is
 *     let go near, a throw off the screen ends it, and a tap brings the curtain back. A tap on the app below does nothing to it. A YouTube address's start (&t=) is where it starts. Media streams from its owner; tiffin keeps none.
 *   - Full screen is sideways, as in YouTube's own app. An iPhone's own full screen stays upright under the
 *     rotation lock, so YouTube's button is off (fs=0) and the app's, in the same corner, turns the curtain sideways.
 *   - Every other https link opens at once in the in-app browser (on a home-screen app, window.open is the system's
 *     in-app browser), from a page or from the talk alike. Only when a browser holds it back does a sheet name where it goes.
 * Only messages from the app's own frames count, and only https addresses.
 */

const NAME = { video: 'YouTube', youtube: 'YouTube', spotify: 'Spotify', apple: 'Apple Music', soundcloud: 'SoundCloud' } as const;
const CORNER_MS = 3000;

type Lockable = ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void };

/** A command to a YouTube player through its iframe API. */
function yt(w: Window, func: string): void {
  const m = func === 'listening' ? { event: 'listening', id: 1, channel: 'widget' } : { event: 'command', func, args: [] };
  w.postMessage(JSON.stringify(m), 'https://www.youtube-nocookie.com');
}

/** A command to a SoundCloud widget through its widget API. */
function sc(w: Window, method: string, value?: string): void {
  w.postMessage(JSON.stringify(value ? { method, value } : { method }), 'https://w.soundcloud.com');
}

/** Listens for pages asking to open something: plays it in the player curtain, or opens the in-app browser. */
/** Its curtain, or its link's sheet, lies over whatever is on screen: Escape is its own (docs/INTERACTION_SPEC.md §1.1). */
export const playerUp = (): boolean => document.body.hasAttribute('data-player-open') || document.querySelector('.out') !== null;

export function Player({ onUp }: { /** It lies over the screen, or no more. */ onUp?: (up: boolean) => void } = {}): JSX.Element | null {
  const [media, setMedia] = useState<Media | null>(null);
  const [link, setLink] = useState<string | null>(null);
  // mini: the small window floating over the app; corner: where it stands; move: the finger carrying it, in pixels.
  const [mini, setMini] = useState(false), [corner2, setCorner2] = useState<Corner>('tr'), [wide, setWide] = useState(false);
  const lastTap = useRef(0), tapT = useRef<number | undefined>(undefined);
  const [drag, setDrag] = useState(0), [move2, setMove2] = useState<{ x: number; y: number } | null>(null);
  const carry = useRef<{ x: number; y: number; moved: boolean } | null>(null), flipFrom = useRef<{ x: number; y: number } | null>(null);
  const [full, setFull] = useState(false), [paused, setPaused] = useState(false), [corner, setCorner] = useState(false);
  const asker = useRef<Window | null>(null), player = useRef<HTMLIFrameElement | null>(null);
  const pull = useRef<{ y: number; dy: number; moved: boolean; pts: [number, number][] } | null>(null);
  const curtain = useRef<HTMLDivElement | null>(null), cornerT = useRef<number | undefined>(undefined);
  const unmuted = useRef(0), rescued = useRef(false);

  const flash = (): void => { setCorner(true); clearTimeout(cornerT.current); cornerT.current = window.setTimeout(() => setCorner(false), CORNER_MS); };
  const goFull = (): void => {
    setFull(true); flash();
    const el = curtain.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    const ask = el?.requestFullscreen ?? el?.webkitRequestFullscreen;
    if (!el || !ask) return;   // an iPhone: the curtain is turned sideways by CSS instead
    void (async () => { try { await ask.call(el); await (screen.orientation as Lockable | undefined)?.lock?.('landscape'); } catch { /* refused: CSS turns it */ } })();
  };
  const leaveFull = (): void => {
    setFull(false); flash();
    try { (screen.orientation as Lockable | undefined)?.unlock?.(); } catch { /* not lockable */ }
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  };

  // The browser's own way out of full screen brings the curtain back too.
  useEffect(() => {
    const left = (): void => { if (!document.fullscreenElement) setFull(false); };
    document.addEventListener('fullscreenchange', left); return () => document.removeEventListener('fullscreenchange', left);
  }, []);
  // A touch on the video goes into YouTube's frame; the app sees only its own window losing focus. That shows the
  // corner, as YouTube shows its controls, and focus comes back so the next touch is seen too.
  useEffect(() => {
    if (!media) return;
    const touched = (): void => { setTimeout(() => {
      if (player.current && document.activeElement === player.current) { flash(); player.current.blur(); window.focus(); }
    }, 0); };
    addEventListener('blur', touched); return () => removeEventListener('blur', touched);
  }, [media]);
  useEffect(() => { if (!media) { setFull(false); setPaused(false); setWide(false); } rescued.current = false; unmuted.current = 0; }, [media]);
  useEffect(() => () => clearTimeout(tapT.current), []);
  useEffect(() => { document.body.toggleAttribute('data-player-full', full); }, [full]);
  useEffect(() => {
    // Where an address goes, whoever asked: a page's frame (which then hears the player's time) or the app (src/opener.ts).
    const route = (url: unknown, from: Window | null): void => {
      const o = outOf(url); if (!o) return;
      if (o.kind === 'link') {
        const w = window.open(o.url, '_blank');
        if (w) { try { w.opener = null; } catch { /* other origin */ } return; }
        setLink(o.url); return;
      }
      asker.current = from; setMini(false);
      if (o.kind === 'audio') { setMedia(o); return; }
      // It plays at once; whether its owner lets it play elsewhere is asked beside it, and a no hands it over to YouTube.
      setMedia({ ...o, embed: undefined });
      const mine = (cur: Media | null): boolean => cur?.kind === 'video' && cur.id === o.id;
      void fetch(`/api/youtube/${o.id}`).then((r) => r.json() as Promise<{ embeddable?: boolean }>)
        .then((j) => setMedia((cur) => (mine(cur) ? { ...o, embed: j.embeddable === true } : cur)))
        .catch(() => setMedia((cur) => (mine(cur) ? { ...o, embed: false } : cur)));
    };
    const heard = (e: MessageEvent): void => {
      const m = e.data as { tiffin?: string; url?: unknown } | null;
      if (m?.tiffin !== 'open' || !e.source) return;
      if (![...document.querySelectorAll('iframe')].some((f) => f.contentWindow === e.source && f !== player.current)) return;
      route(m.url, e.source as Window);
    };
    const asked = (e: Event): void => route((e as CustomEvent<unknown>).detail, null);
    // The player's time goes to the page that asked for it, and only to that one.
    const played = (e: MessageEvent): void => {
      if (!player.current || e.source !== player.current.contentWindow) return;
      const at = playtimeOf(e.origin, e.data);
      if (at) setPaused(!at.playing);
      // the phone paused it for being unmuted without a tap: on it goes, muted, once
      if (at && !at.playing && !rescued.current && Date.now() - unmuted.current < 1500 && player.current.contentWindow) {
        rescued.current = true; yt(player.current.contentWindow, 'mute'); yt(player.current.contentWindow, 'playVideo');
      }
      if (at && media) asker.current?.postMessage({ tiffin: 'playtime', url: media.url, t: at.t, playing: at.playing }, '*');
    };
    addEventListener('message', heard); addEventListener('message', played); addEventListener(OUT, asked);
    return () => { removeEventListener('message', heard); removeEventListener('message', played); removeEventListener(OUT, asked); };
  }, [media]);
  const open = Boolean((media && !mini) || link);
  useEffect(() => { onUp?.(open); }, [open]);
  // Like the agent curtain, the app steps down under the player by the curtain's height.
  useEffect(() => {
    const root = document.documentElement;
    document.body.toggleAttribute('data-player', Boolean(media));
    document.body.toggleAttribute('data-player-open', Boolean(media && !mini));
    if (!media || mini) { root.style.setProperty('--player-h', '0px'); return; }
    const el = curtain.current; if (!el) return;
    // sideways full screen covers everything: the app stays where the curtain left it
    const read = (): void => { if (el.dataset.full !== 'true') root.style.setProperty('--player-h', el.offsetHeight + 'px'); };
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, [media, mini]);
  // The system's back (a phone's gesture or button) closes the sheet, then lifts the player away (src/opener.ts).
  useLayoutEffect(() => {
    const from = flipFrom.current, el = curtain.current; flipFrom.current = null;
    if (!from || !el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const b = el.getBoundingClientRect();
    el.animate?.([{ translate: `${from.x - b.left}px ${from.y - b.top}px` }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.32, .72, 0, 1)' });
  }, [corner2]);
  // Turned wide or back, it grows from its corner: a scale from the old width to the new (nothing in its layout is animated).
  const wasW = useRef(0);
  useLayoutEffect(() => {
    const el = curtain.current; if (!el || !mini) { wasW.current = 0; return; }
    const from = wasW.current, w = el.offsetWidth; wasW.current = w;
    if (!from || from === w || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.animate?.([{ scale: String(from / w) }, { scale: '1' }], { duration: 320, easing: 'cubic-bezier(.32, .72, 0, 1)' });
  }, [wide, mini]);
  const up_ = Boolean(media) && !mini;
  useEffect(() => (link ? backCloses(() => setLink(null)) : undefined), [link]);
  useEffect(() => (up_ ? backCloses(() => { setFull(false); setMini(true); }) : undefined), [up_]);
  useEffect(() => {
    if (!media && !link) return;
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { if (link || !mini) e.preventDefault(); if (link) setLink(null); else if (full) leaveFull(); else if (!mini) setMini(true); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [media, link, full, mini]);

  const sheet = link && createPortal(<div className="out" role="dialog" aria-label="Link">
    <button className="out-veil" type="button" aria-label="Close" onClick={() => setLink(null)} />
    <div className="out-link"><span>{new URL(link).hostname.replace(/^www\./, '')}</span>
      <a href={link} target="_blank" rel="noopener noreferrer" onClick={() => setLink(null)}>Open
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg></a></div>
  </div>, document.body);
  if (!media) return sheet || null;

  const name = media.kind === 'video' ? NAME.video : NAME[media.from];
  const shown = media.kind === 'audio' || media.embed !== false;
  // The person tapped to watch, so it plays at once: YouTube by its own autoplay and a playVideo command,
  // then unmuted; Spotify and SoundCloud by their embeds' play commands. Where the phone answers the unmute by pausing, it plays on muted.
  const started = (): void => {
    const w = player.current?.contentWindow; if (!w) return;
    if (media.kind === 'video' || media.from === 'youtube') {
      yt(w, 'listening'); yt(w, 'playVideo');
      for (const ms of [250, 900]) setTimeout(() => { const f = player.current?.contentWindow; if (f) { unmuted.current = Date.now(); yt(f, 'unMute'); } }, ms);
      if (media.kind === 'video') flash();
    } else if (media.from === 'soundcloud') for (const ms of [300, 1200]) setTimeout(() => {
      const f = player.current?.contentWindow; if (!f) return;
      for (const ev of ['play', 'pause', 'finish', 'playProgress']) sc(f, 'addEventListener', ev);
      sc(f, 'play');
    }, ms);
    else if (media.from === 'spotify') for (const ms of [300, 1200]) setTimeout(() => player.current?.contentWindow?.postMessage({ command: 'play' }, 'https://open.spotify.com'), ms);
  };
  // A tap on the curtain's foot, or a pull up on it, shrinks it to the small window. The pull is kept in a ref: a flick let go
  // before the next draw is still read whole.
  const down = (e: RPointerEvent): void => { pull.current = { y: e.clientY, dy: 0, moved: false, pts: [[e.timeStamp, e.clientY]] }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); };
  const move = (e: RPointerEvent): void => {
    const p = pull.current; if (!p) return;
    if (Math.abs(e.clientY - p.y) > 8) p.moved = true;
    p.dy = Math.max(-200, Math.min(0, e.clientY - p.y)); p.pts.push([e.timeStamp, e.clientY]);
    while (p.pts.length > 2 && e.timeStamp - p.pts[0]![0] > 100) p.pts.shift();
    setDrag(p.dy);
  };
  const up = (e: RPointerEvent): void => {
    const p = pull.current; pull.current = null; setDrag(0);
    if (!p || e.type === 'pointercancel') return;
    const a = p.pts[0]!, b = p.pts[p.pts.length - 1]!, v = e.timeStamp - b[0] > 160 ? 0 : (b[1] - a[1]) / Math.max(16, b[0] - a[0]);
    const el = curtain.current;
    if (footShrinks(p.dy, v, el?.offsetHeight ?? 0, p.moved)) setMini(true);
  };
  // The small window: carried by the finger, let go near a corner it goes there; thrown off the screen it ends; a tap grows it back;
  // a double tap turns it wide (the phone's width) or back.
  const hold = (e: RPointerEvent): void => { carry.current = { x: e.clientX, y: e.clientY, moved: false }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); };
  const carryOn = (e: RPointerEvent): void => {
    const c = carry.current; if (!c) return;
    const x = e.clientX - c.x, y = e.clientY - c.y;
    if (!c.moved && Math.hypot(x, y) < 8) return;
    c.moved = true; setMove2({ x, y });
  };
  const letGo = (): void => {
    const c = carry.current; carry.current = null; if (!c) return;
    if (!c.moved) {
      setMove2(null); const now = Date.now();
      if (isDouble(lastTap.current, now)) { clearTimeout(tapT.current); lastTap.current = 0; setWide((w) => !w); return; }
      lastTap.current = now; clearTimeout(tapT.current);
      tapT.current = window.setTimeout(() => { lastTap.current = 0; setMini(false); }, DOUBLE_MS);
      return;
    }
    const box = curtain.current?.getBoundingClientRect(); setMove2(null);
    if (!box) return;
    const W = innerWidth, H = innerHeight, cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    if (thrownOff(box, W)) { setMedia(null); setMini(false); return; }
    // It glides from where it was let go to its corner (a transform from the old place to the new: nothing in its layout moves).
    flipFrom.current = { x: box.left, y: box.top };
    setCorner2(cornerOf(cx, cy, W, H));
  };
  return <>{sheet}{createPortal(<>
    <div className="pcurtain" role="region" aria-label={`${name} player`} data-kind={media.kind === 'video' ? 'video' : media.from} data-mini={mini} data-wide={wide} data-corner={corner2} data-full={full} ref={curtain}
      style={drag ? { translate: `0 ${drag}px`, transition: 'none' } : move2 ? { translate: `${move2.x}px ${move2.y}px`, transition: 'none' } : undefined}>
      <div className="pc-stage">
        {shown && <div className="pc-frame" style={media.kind === 'audio' && media.h ? { height: media.h } : undefined}>
          <iframe ref={player} src={playerSrc(media, location.origin)} title={name} onLoad={started} referrerPolicy="strict-origin-when-cross-origin"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write" allowFullScreen />
          {media.kind === 'video' && !mini && <button className="pc-full" type="button" data-shown={corner || paused}
            aria-label={full ? 'Back to the player' : 'Full screen'} onClick={full ? leaveFull : goFull}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}</svg></button>}</div>}
        {media.kind === 'video' && media.embed === false && <a className="pc-out" href={media.url} target="_blank" rel="noopener noreferrer" onClick={() => setMedia(null)}>Watch on YouTube</a>}
      </div>
      {!mini && !full && <div className="pc-pull" aria-hidden="true" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />}
      {mini && <button className="pc-hit" type="button" aria-label={`Show the ${name} player`} onPointerDown={hold} onPointerMove={carryOn} onPointerUp={letGo} onPointerCancel={letGo}
        aria-keyshortcuts="W" onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setMini(false); else if (e.key === 'w' || e.key === 'W') setWide((w) => !w); }} />}
    </div>
  </>, document.body)}</>;
}
